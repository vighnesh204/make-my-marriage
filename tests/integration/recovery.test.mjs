import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { test } from "node:test";
import "./register-source.mjs";
import { installRecoveryDatabase } from "./recovery-database.mjs";

const origin = "https://recovery.invalid";
process.env.NODE_ENV = "test";
process.env.NEXT_PUBLIC_APP_URL = origin;
process.env.MONGODB_URI = "mongodb://127.0.0.1:1/isolated";
process.env.SESSION_HMAC_KEY = randomBytes(32).toString("hex");

const db = installRecoveryDatabase();
const { POST: signup } = await import("@/app/api/auth/signup/route");
const { POST: login } = await import("@/app/api/auth/login/route");
const { POST: reset } = await import("@/app/api/auth/reset-password/route");
const { handleRecovery } = await import("@/modules/auth/recovery.http");
const { requestReset } = await import("@/modules/auth/recovery.service");
const { insertSession } = await import("@/modules/auth/auth.repository");
const { PasswordResetToken } = await import("@/modules/auth/password-reset-token.model");
const { resolveSession } = await import("@/modules/auth/session.service");
const { emailTransport } = await import("@/server/email/transport");

const email = "recovery@example.invalid";
const password = "an isolated old password";
const replacement = "a replacement passphrase";
const randomToken = () => randomBytes(32).toString("base64url");

function post(body, source = origin) {
  return new Request(origin + "/api/auth/", {
    method: "POST", headers: { origin: source, host: "recovery.invalid", "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function forgot(address) {
  const scheduled = [];
  const response = await handleRecovery(post({ email: address }), "forgot-password", (job) => scheduled.push(job));
  for (const job of scheduled) await job();
  return response;
}

async function issue() {
  const response = await forgot(email.toUpperCase());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  const message = emailTransport.take(email);
  assert.ok(message?.html.includes("Make My Marriage"));
  const url = new URL(message.text.split("\n\n")[2]);
  assert.ok(url.origin === origin && url.pathname === "/reset-password" && url.search === "");
  assert.ok(message.html.includes(url.href));
  const token = new URLSearchParams(url.hash.slice(1)).get("token");
  const stored = db.tokens.at(-1);
  const hash = createHmac("sha256", Buffer.from(process.env.SESSION_HMAC_KEY, "hex"))
    .update("password-reset:").update(token).digest("hex");
  assert.ok(token.length === 43 && hash === stored.tokenHash && !JSON.stringify(stored).includes(token));
  assert.ok(stored.expiresAt > new Date());
  return token;
}

test("recovery enforces origin, request shape, password policy and token indexes", async () => {
  const indexes = PasswordResetToken.schema.indexes();
  assert.ok(indexes.some(([fields, options]) => fields.tokenHash && options.unique));
  assert.ok(indexes.some(([fields, options]) => fields.expiresAt && options.expireAfterSeconds === 0));
  assert.ok(indexes.some(([fields]) => fields.userId));
  assert.equal((await forgot("bad")).status, 400);
  assert.equal((await handleRecovery(post({ email }, "https://foreign.invalid"), "forgot-password")).status, 403);
  assert.equal((await reset(post({}, "https://foreign.invalid"))).status, 403);
  for (const input of [{ token: "bad", password }, { token: randomToken(), password: "short" },
    { token: randomToken(), password, userId: "other" }]) {
    assert.equal((await reset(post(input))).status, 400);
  }
});

test("offline recovery revokes all account sessions, rejects replay and preserves other accounts", async () => {
  const account = await signup(post({ name: "Test", email, password }));
  const other = await signup(post({ name: "Other", email: "other@example.invalid", password }));
  const second = await login(post({ email, password }));
  assert.equal(account.status, 201);
  assert.equal(second.status, 200);
  const cookie = (response) => response.headers.get("set-cookie").split(";")[0].split("=")[1];
  const oldHash = db.users[0].passwordHash;
  const unknown = await forgot("missing@example.invalid");
  assert.equal(unknown.status, 200);
  assert.deepEqual(await unknown.json(), { success: true });
  assert.equal(db.tokens.length, 0);

  const expired = await issue();
  db.tokens.at(-1).expiresAt = new Date(0);
  const attempt = (token) => reset(post({ token, password: replacement }));
  assert.equal((await (await attempt(expired)).json()).error.code, "TOKEN_EXPIRED");
  assert.equal((await (await attempt(randomToken())).json()).error.code, "INVALID_TOKEN");
  const earlier = await issue();
  const token = await issue();
  db.failRevocation = true;
  assert.equal((await attempt(token)).status, 503);
  db.failRevocation = false;
  assert.ok(db.users[0].passwordHash === oldHash && !db.tokens.at(-1).usedAt && db.sessions.length === 3);

  const responses = await Promise.all([attempt(token), attempt(token)]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
  const success = responses.find((r) => r.status === 200);
  assert.deepEqual(await success.json(), { success: true });
  assert.equal(success.headers.has("set-cookie"), false);
  assert.ok(db.users[0].passwordHash !== oldHash && db.users[0].passwordHash.startsWith("scrypt$"));
  assert.ok(db.tokens.at(-1).usedAt);
  for (const link of [earlier, token]) assert.equal((await (await attempt(link)).json()).error.code, "INVALID_TOKEN");
  for (const old of [account, second]) assert.equal(await resolveSession(cookie(old)), null);
  assert.ok(await resolveSession(cookie(other)));
  assert.equal(await insertSession(db.users[0]._id, oldHash, randomToken(), new Date()), false);
  assert.equal((await login(post({ email, password }))).status, 401);
  assert.equal((await login(post({ email, password: replacement }))).status, 200);
});

test("delivery failure removes its token and does not expose transport errors", async () => {
  const recipient = "delivery@example.invalid";
  assert.equal((await signup(post({ name: "Delivery", email: recipient, password }))).status, 201);
  const before = db.tokens.length;
  await assert.rejects(requestReset(recipient, { async send() { throw new Error("private failure"); } }),
    { message: "Recovery delivery unavailable." });
  assert.equal(db.tokens.length, before);
});

test("normalized email and token limits are independent of account existence", async () => {
  const token = randomToken();
  for (let i = 0; i < 6; i++) {
    assert.equal((await forgot(i % 2 ? "NONE@example.invalid" : "none@example.invalid")).status, i < 5 ? 200 : 429);
    assert.equal((await reset(post({ token, password }))).status, i < 5 ? 400 : 429);
  }
});
