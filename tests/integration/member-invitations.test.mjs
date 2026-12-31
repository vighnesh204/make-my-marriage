import assert from "node:assert/strict";
import { randomBytes, createHmac } from "node:crypto";
import { test } from "node:test";
import mongoose from "mongoose";
import "./register-source.mjs";
import { installRecoveryDatabase } from "./recovery-database.mjs";

const origin = "https://members.invalid";
const key = randomBytes(32);
Object.assign(process.env, {
  NODE_ENV: "test", NEXT_PUBLIC_APP_URL: origin,
  MONGODB_URI: "mongodb://127.0.0.1:1/offline", SESSION_HMAC_KEY: key.toString("hex"),
  GALLERY_TOKEN_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
});
const db = installRecoveryDatabase();
// Serialize fixture snapshots so a failing transaction cannot roll back a different commit.
const transact = mongoose.connection.transaction;
let tail = Promise.resolve();
mongoose.connection.transaction = (work) => {
  const result = tail.then(() => transact(work));
  tail = result.catch(() => {});
  return result;
};
const { NextRequest } = await import("next/server");
const { POST, GET } = await import("@/app/api/members/invitations/route");
const { DELETE } = await import("@/app/api/members/invitations/[invitationId]/route");
const { WeddingMemberInvitation: Invitation } = await import("@/modules/members/wedding-member-invitation.model");
const { createSession } = await import("@/server/auth/session");
const { emailTransport } = await import("@/server/email/transport");

const id = () => new mongoose.Types.ObjectId();
function account(role = "ADMIN", expired = false) {
  const weddingId = id();
  const userId = id();
  const email = "user-" + userId + "@example.invalid";
  db.users.push({ _id: userId, name: "Test", email, emailNormalized: email });
  db.weddings.push({ _id: weddingId, groomName: "Raj", brideName: "Riya <test>", weddingDate: "2030-01-01",
    website: { slug: "private-" + weddingId }, gallery: { enabled: false } });
  if (role) db.members.push({ _id: id(), role, userId, weddingId });
  const { token, tokenHash, expiresAt } = createSession(key);
  db.sessions.push({ _id: id(), userId, tokenHash, expiresAt: expired ? new Date(0) : expiresAt });
  return { weddingId, userId, email, token };
}

function request(method, account, { data, path = "", headers } = {}) {
  return new NextRequest(origin + "/api/members/invitations" + path, {
    method, headers: {
      origin, host: "members.invalid", "content-type": "application/json",
      ...(account ? { cookie: "mmm_session=" + account.token } : {}), ...headers,
    },
    body: JSON.stringify(data),
  });
}
const send = (account, data, headers) => POST(request("POST", account, { data, headers }));
const list = (account, path) => GET(request("GET", account, { path }));
function revoke(account, invitationId, headers) {
  return DELETE(request("DELETE", account, { path: "/" + invitationId, headers }),
    { params: Promise.resolve({ invitationId }) });
}

test("invitation model enforces hash uniqueness, a partial pending index and non-TTL expiry", () => {
  const indexes = Invitation.schema.indexes();
  assert.equal(Invitation.collection.name, "wedding_member_invitations");
  assert.equal(Invitation.schema.path("tokenHash").options.select, false);
  assert.ok(indexes.some(([fields, options]) => fields.tokenHash && options.unique));
  assert.ok(indexes.some(([fields, options]) => fields.weddingId && fields.emailNormalized && options.unique &&
    options.partialFilterExpression?.status === "PENDING"));
  assert.ok(indexes.some(([fields]) => fields.weddingId && fields.status));
  assert.ok(indexes.some(([fields]) => fields.emailNormalized && !fields.weddingId));
  assert.ok(indexes.some(([fields, options]) => fields.expiresAt && options.expireAfterSeconds === undefined));
});

test("creation returns the contract, stores only a scoped hash and delivers a private branded email", async (t) => {
  const log = t.mock.method(console, "info", () => {});
  const admin = account();
  const email = "Guest@Example.invalid";
  const start = Date.now();
  const response = await send(admin, { email: " " + email + " " });
  assert.equal(response.status, 201);
  const row = db.invitations.at(-1);
  assert.equal(row.emailNormalized, email.toLowerCase());
  assert.ok(row.weddingId.equals(admin.weddingId) && row.invitedByUserId.equals(admin.userId));
  assert.ok(row.expiresAt.getTime() >= start + 604800000 && row.expiresAt.getTime() <= Date.now() + 604800000);
  const message = emailTransport.take(email);
  assert.ok(message?.subject.includes("Make My Marriage"));
  assert.ok(message.html.includes("Raj &amp; Riya &lt;test&gt;") && !message.html.includes("<test>"));
  assert.ok(message.text.includes("Manager") && message.text.includes(row.expiresAt.toUTCString()));
  const token = message.text.match(/member-invitations\/open#([\w-]{43})\s/)?.[1];
  assert.ok(token && message.html.includes(origin + "/member-invitations/open#" + token));
  assert.ok(row.tokenHash === createHmac("sha256", key).update("member-invitation:" + token).digest("hex"));
  const body = await response.json();
  const pending = await list(admin);
  assert.equal(pending.headers.get("cache-control"), "private, no-store");
  const collection = await pending.json();
  const exposed = JSON.stringify([body, collection, log.mock.calls.map((call) => call.arguments)]);
  assert.ok(!exposed.includes(token) && !exposed.includes(row.tokenHash) && !JSON.stringify(row).includes(token));
  assert.ok(!JSON.stringify(log.mock.calls.map((call) => call.arguments)).includes(email));
  assert.deepEqual(body.data, { id: row._id.toString(), email, role: "MANAGER", status: "PENDING", expiresAt: row.expiresAt.toISOString() });
  assert.deepEqual(collection.data, [{ ...body.data, createdAt: row.createdAt.toISOString() }]);
  assert.deepEqual(collection.pagination, { page: 1, limit: 50, total: 1, totalPages: 1 });
});

test("all three operations reject Managers, missing, expired, invalid and archived access", async () => {
  const archived = account();
  db.weddings.at(-1).deletedAt = new Date();
  for (const [actor, expected] of [[undefined, 401], [{ token: "bad" }, 401], [account("ADMIN", true), 401],
    [archived, 403], [account("MANAGER"), 403]]) {
    assert.equal((await send(actor, { email: "never@example.invalid" })).status, expected);
    assert.equal((await list(actor)).status, expected);
    assert.equal((await revoke(actor, id().toString())).status, expected);
  }
  assert.ok(!emailTransport.take("never@example.invalid"));
});

test("validation, origin and stale tab checks reject untrusted input", async () => {
  const admin = account();
  const email = "bad@example.invalid";
  for (const data of [{}, { email: "wrong" }, { email, role: "owner" }, { email, role: null },
    { email, weddingId: id() }, { email, tokenHash: "bad" }]) {
    assert.equal((await send(admin, data)).status, 400);
  }
  for (const headers of [{ origin: "https://other.invalid" }, { host: "other.invalid" },
    { "x-expected-wedding-id": id().toString() }, { "x-expected-user-id": id().toString() }]) {
    assert.equal((await send(admin, { email }, headers)).status, 403);
    assert.equal((await revoke(admin, id().toString(), headers)).status, 403);
  }
  assert.equal((await revoke(admin, "12")).status, 400);
  for (const path of ["?weddingId=x", "?page=1&page=2", "?limit=101", "?page=0"]) {
    assert.equal((await list(admin, path)).status, 400);
  }
});

test("rejected invitations and missing revocations do not advance the wedding version", async () => {
  const admin = account();
  const version = () => db.weddings.find((row) => row._id.equals(admin.weddingId)).__v ?? 0;
  assert.equal((await send(admin, { email: admin.email })).status, 409);
  assert.equal(version(), 0);
  assert.equal((await revoke(admin, id().toString())).status, 404);
  assert.equal(version(), 0);
});

test("existing members and case-insensitive concurrent duplicates cannot join the pending list twice", async (t) => {
  const admin = account();
  assert.equal((await send(admin, { email: admin.email.toUpperCase() })).status, 409);
  const deliveries = t.mock.method(emailTransport, "send");
  const email = "race@example.invalid";
  const results = await Promise.all([send(admin, { email, role: "ADMIN" }), send(admin, { email: email.toUpperCase() })]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
  assert.equal(deliveries.mock.callCount(), 1);
  assert.equal((await send(admin, { email })).status, 409);
  const pending = await (await list(admin)).json();
  assert.equal(pending.data.length, 1);
  assert.equal(pending.data[0].role, "ADMIN");
});

test("only the owning wedding can list or revoke, and only while pending", async () => {
  const admin = account();
  const other = account();
  const email = "shared@example.invalid";
  const item = (await (await send(admin, { email })).json()).data;
  assert.equal((await send(other, { email })).status, 201);
  assert.equal((await revoke(other, item.id)).status, 404);
  assert.equal((await (await list(other)).json()).data.some((x) => x.id === item.id), false);
  assert.equal((await revoke(admin, item.id)).status, 200);
  assert.equal((await revoke(admin, item.id)).status, 404);
  assert.equal((await (await list(admin)).json()).data.length, 0);
  const accepted = db.invitations.at(-1);
  accepted.status = "ACCEPTED";
  assert.equal((await revoke(other, accepted._id.toString())).status, 404);
});

test("expired replacement retires the old ID atomically and rolls back on failure", async (t) => {
  const admin = account();
  const email = "expired@example.invalid";
  const original = (await (await send(admin, { email })).json()).data;
  db.invitations.at(-1).expiresAt = new Date(0);
  assert.equal((await (await list(admin)).json()).pagination.total, 0);
  assert.equal((await revoke(admin, original.id)).status, 404);
  const save = t.mock.method(Invitation.prototype, "save", async () => { throw new Error("Simulated failed insert"); });
  assert.equal((await send(admin, { email })).status, 503);
  assert.equal(db.invitations.at(-1).status, "PENDING");
  save.mock.restore();
  const responses = await Promise.all([send(admin, { email }), send(admin, { email })]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  assert.equal(db.invitations.at(-2).status, "REVOKED");
  assert.equal(db.invitations.at(-1).status, "PENDING");
  assert.ok(!db.invitations.at(-1)._id.equals(original.id));
  assert.ok(db.invitations.at(-2).tokenHash !== db.invitations.at(-1).tokenHash);
});

test("failed delivery revokes the new record, hides provider details and permits a fresh attempt", async (t) => {
  const admin = account();
  const email = "failure@example.invalid";
  const failure = t.mock.method(emailTransport, "send", async () => { throw new Error("private transport error"); });
  const response = await send(admin, { email });
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("private transport error"));
  assert.equal(db.invitations.at(-1).status, "REVOKED");
  failure.mock.restore();
  assert.equal((await send(admin, { email })).status, 201);
  assert.equal((await send(admin, { email: "next@example.invalid" })).status, 201);
  const page = await (await list(admin, "?limit=1&page=2")).json();
  assert.equal(page.data.length, 1);
  assert.equal(page.pagination.totalPages, 2);
});

test("repeated creation attempts are throttled per Admin", async () => {
  const admin = account();
  for (let i = 0; i < 10; i++) assert.equal((await send(admin, {})).status, 400);
  assert.equal((await send(admin, {})).status, 429);
});

const { GET: preview } = await import("@/app/api/public/member-invitations/[token]/route");
const { POST: accept } = await import("@/app/api/member-invitations/[token]/accept/route");
const { GET: exchange } = await import("@/app/(onboarding)/member-invitations/[token]/route");
const { POST: exchangeFragment } = await import("@/app/(onboarding)/member-invitations/context/route");
const { createWedding } = await import("@/modules/wedding/wedding.service");
const { WeddingMembership } = await import("@/modules/members/wedding-membership.model");
const { requireSession } = await import("@/modules/auth/session.service");
const { joinedWedding, reviewInvitation } = await import("@/modules/members/acceptance.service");
const { readInvitationCookie, confirmationReference, INVITATION_COOKIE, invitationHash } = await import("@/modules/members/invitation-token");
const { postAuthDestination } = await import("@/modules/auth/navigation");

async function inviteFor(recipient, role = "MANAGER") {
  const admin = account();
  const email = recipient.email.toUpperCase();
  const result = await send(admin, { email, role });
  assert.equal(result.status, 201);
  const token = emailTransport.take(email)?.text.match(/member-invitations\/open#([\w-]{43})\s/)?.[1];
  assert.ok(token);
  return { token, admin, row: db.invitations.at(-1) };
}

function callLink(handler, token, actor, { headers, body, context } = {}) {
  const method = handler === accept ? "POST" : "GET";
  const cookies = [actor && "mmm_session=" + actor.token, context && INVITATION_COOKIE + "=" + context].filter(Boolean);
  const path = handler === preview ? "/api/public/member-invitations/" : handler === accept ? "/api/member-invitations/" : "/member-invitations/";
  return handler(new NextRequest(origin + path + token + (handler === accept ? "/accept" : ""), {
    method, headers: { host: "members.invalid", origin, cookie: cookies.join("; "), "content-type": "application/json", ...headers },
    body: JSON.stringify(body),
  }), { params: Promise.resolve({ token }) });
}

async function expectError(response, status, code) {
  assert.equal(response.status, status);
  const body = await response.json();
  assert.equal(body.error.code, code);
  assert.ok(!body.data);
}

test("preview is read-only and projects only approved fields, even for an authenticated visitor", async (t) => {
  const recipient = account(null);
  const { token, row } = await inviteFor(recipient);
  const log = t.mock.method(console, "info", () => {});
  for (const actor of [undefined, recipient]) {
    const response = await callLink(preview, token, actor);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const body = await response.json();
    assert.deepEqual(body, { data: { email: row.email, role: "MANAGER", requiresLogin: !actor,
      wedding: { brideName: "Riya <test>", groomName: "Raj", weddingDate: "2030-01-01" } } });
  }
  assert.equal(row.status, "PENDING");
  assert.ok(!db.members.some((m) => m.userId.equals(recipient.userId)));
  const logs = JSON.stringify(log.mock.calls.map((c) => c.arguments));
  assert.ok(!logs.includes(token) && !logs.includes(row.tokenHash) && !logs.includes(row.email));
});

test("Admin and Manager grants use the invitation role, audit acceptance and reject replay", async () => {
  for (const role of ["ADMIN", "MANAGER"]) {
    const recipient = account(null);
    const { admin, token, row } = await inviteFor(recipient, role);
    const session = await requireSession(recipient.token);
    assert.equal(await joinedWedding(row.tokenHash, session), null);
    const response = await callLink(accept, token, recipient);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: { weddingId: admin.weddingId.toString(), role } });
    assert.equal(row.status, "ACCEPTED");
    assert.ok(row.acceptedByUserId.equals(recipient.userId));
    assert.ok(row.acceptedAt instanceof Date);
    assert.equal((await joinedWedding(row.tokenHash, session)).member.role, role);
    const stranger = await requireSession(account().token);
    assert.equal(await joinedWedding(row.tokenHash, stranger), null);
    assert.equal((await reviewInvitation(row.tokenHash, stranger)).canOpen, false);
    assert.ok((await reviewInvitation(row.tokenHash, session)).canOpen);
    for (const handler of [preview, accept]) await expectError(await callLink(handler, token, recipient), 409, "INVITATION_ALREADY_ACCEPTED");
    assert.equal((await revoke(admin, row._id.toString())).status, 404);
  }
});

test("no acceptance for invalid sessions, foreign origins, role injection, mismatched email or current members", async () => {
  const recipient = account(null);
  const { token, row } = await inviteFor(recipient);
  for (const actor of [undefined, account(null, true)]) await expectError(await callLink(accept, token, actor), 401, "UNAUTHENTICATED");
  await expectError(await callLink(accept, token, recipient, { headers: { origin: "https://other.invalid" } }), 403, "FORBIDDEN");
  await expectError(await callLink(accept, token, recipient, { body: { role: "ADMIN" } }), 400, "VALIDATION_ERROR");
  await expectError(await callLink(accept, token, account(null)), 403, "INVITATION_EMAIL_MISMATCH");
  const other = account();
  await expectError(await callLink(accept, (await inviteFor(other)).token, other), 409, "ALREADY_HAS_WEDDING");
  assert.equal(row.status, "PENDING");
});

test("invalid, expired, revoked and archived invitations never grant access", async () => {
  const recipient = account(null);
  for (const kind of ["expired", "revoked", "archived", "malformed", "unknown"]) {
    const invitation = await inviteFor(recipient);
    if (kind === "expired") invitation.row.expiresAt = new Date(0);
    if (kind === "revoked") await revoke(invitation.admin, invitation.row._id.toString());
    if (kind === "archived") db.weddings.at(-1).deletedAt = new Date();
    const token = kind === "malformed" ? "bad" : kind === "unknown" ? "X".repeat(43) : invitation.token;
    for (const handler of [preview, accept]) {
      await expectError(await callLink(handler, token, recipient), 400, kind === "expired" ? "TOKEN_EXPIRED" : "INVALID_TOKEN");
    }
    if (kind === "revoked") assert.equal((await reviewInvitation(invitationHash(token), null)).state, "revoked");
  }
  assert.ok(!db.members.some((m) => m.userId.equals(recipient.userId)));
});

test("email fragments become private review cookies only on same-origin requests", async () => {
  const { token, row } = await inviteFor(account(null));
  const exchangeToken = (from, value) => exchangeFragment(new NextRequest(origin + "/member-invitations/context", {
    method: "POST", headers: { origin: from, host: "members.invalid", "content-type": "application/json" },
    body: JSON.stringify(value),
  }));
  const foreign = await exchangeToken("https://other.invalid", token);
  assert.equal(foreign.status, 403);
  assert.equal(foreign.headers.has("set-cookie"), false);
  const result = await exchangeToken(origin, token);
  assert.equal(result.status, 204);
  const cookie = result.cookies.get(INVITATION_COOKIE);
  assert.ok(cookie.httpOnly && cookie.sameSite === "lax" && !cookie.value.includes(token));
  assert.ok(readInvitationCookie(cookie.value) === row.tokenHash);
  assert.equal((await exchangeToken(origin, "bad")).cookies.get(INVITATION_COOKIE).value, "");
  assert.equal(row.status, "PENDING");
});

test("private continuation survives auth, rejects tampering, stale tabs and untrusted return URLs", async () => {
  const actor = account(null);
  const one = await inviteFor(actor);
  const two = await inviteFor(actor);
  const redirect = await callLink(exchange, one.token);
  assert.equal(redirect.status, 303);
  assert.equal(redirect.headers.get("location"), "/member-invitations");
  assert.equal(redirect.headers.get("referrer-policy"), "no-referrer");
  const cookie = redirect.cookies.get(INVITATION_COOKIE);
  assert.ok(cookie.httpOnly && cookie.sameSite === "lax" && !cookie.value.includes(one.token));
  assert.ok(readInvitationCookie(cookie.value) === one.row.tokenHash);
  assert.equal(readInvitationCookie(cookie.value + "bad"), null);
  const session = await requireSession(actor.token);
  const confirm = confirmationReference(one.row.tokenHash, session.sessionId.toString());
  const headers = { "X-Invitation-Confirmation": confirm };
  await expectError(await callLink(accept, "confirm", actor, { context: cookie.value }), 400, "INVALID_TOKEN");
  const other = (await callLink(exchange, two.token)).cookies.get(INVITATION_COOKIE);
  for (const [user, context] of [[actor, other.value], [actor, undefined], [account(null), cookie.value]]) {
    await expectError(await callLink(accept, "confirm", user, { context, headers }), 400, "INVALID_TOKEN");
  }
  assert.equal(two.row.status, "PENDING");
  assert.equal((await callLink(accept, "confirm", actor, { context: cookie.value, headers })).status, 200);
  assert.equal(postAuthDestination("/member-invitations"), "/member-invitations");
  for (const unsafe of ["/member-invitations/secret", "/member-invitations?next=https://other.invalid", "//other.invalid", "/member-invitations/joined"]) {
    assert.equal(postAuthDestination(unsafe), "/");
  }
});

test("failed membership insert rolls back the claim, then overlapping accepts produce one grant", async (t) => {
  const actor = account(null);
  const { token, row } = await inviteFor(actor);
  const save = t.mock.method(WeddingMembership.prototype, "save", async () => { throw new Error("private error"); });
  await expectError(await callLink(accept, token, actor), 503, "INTERNAL_ERROR");
  save.mock.restore();
  const current = db.invitations.find((item) => item._id.equals(row._id));
  assert.equal(current.status, "PENDING");
  assert.equal(current.acceptedAt, undefined);
  const results = await Promise.all([callLink(accept, token, actor), callLink(accept, token, actor)]);
  assert.deepEqual(results.map((response) => response.status).sort(), [200, 409]);
  assert.equal(db.members.filter((m) => m.userId.equals(actor.userId)).length, 1);
});

test("acceptance competes safely with revocation and wedding creation", async () => {
  const actor = account(null);
  const first = await inviteFor(actor);
  const [accepted, revoked] = await Promise.all([callLink(accept, first.token, actor), revoke(first.admin, first.row._id.toString())]);
  assert.equal(Number(accepted.ok) + Number(revoked.ok), 1);
  assert.equal(db.members.some((m) => m.userId.equals(actor.userId)), accepted.ok);
  assert.equal(first.row.status, accepted.ok ? "ACCEPTED" : "REVOKED");

  const other = account(null);
  const second = await inviteFor(other);
  const [result, wedding] = await Promise.all([
    callLink(accept, second.token, other),
    createWedding(other.userId, { groomName: "Ari", brideName: "Mira", weddingDate: "2030-11-11",
      timeZone: "Asia/Kolkata", location: { city: "Delhi" } }),
  ]);
  assert.equal(Number(result.ok) + Number(Boolean(wedding)), 1);
  assert.equal(db.members.filter((m) => m.userId.equals(other.userId)).length, 1);
  assert.equal(second.row.status, result.ok ? "ACCEPTED" : "PENDING");
});
