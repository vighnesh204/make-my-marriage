import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";
import mongoose from "mongoose";
import "./register-source.mjs";
import { installRecoveryDatabase } from "./recovery-database.mjs";

const origin = "https://members.invalid";
const key = randomBytes(32);
Object.assign(process.env, {
  NODE_ENV: "test", NEXT_PUBLIC_APP_URL: origin, SESSION_HMAC_KEY: key.toString("hex"),
  MONGODB_URI: "mongodb://127.0.0.1:1/offline",
});
const db = installRecoveryDatabase();
const transaction = mongoose.connection.transaction;
// Serialize snapshots like the other invitation fixtures. Check separately that the
// production code writes the shared wedding version and reauthorizes on retries.
let tail = Promise.resolve();
mongoose.connection.transaction = (work) => {
  const result = tail.then(() => transaction(work));
  tail = result.catch(() => {});
  return result;
};

const { NextRequest } = await import("next/server");
const { createSession } = await import("@/server/auth/session");
const { PATCH, DELETE } = await import("@/app/api/members/[membershipId]/route");
const { GET: me } = await import("@/app/api/auth/me/route");
const { GET: list } = await import("@/app/api/members/route");
const { GET: invitations } = await import("@/app/api/members/invitations/route");
const { requireSession } = await import("@/modules/auth/session.service");
const { requireAdmin, ForbiddenError } = await import("@/server/auth/authorization");
const { changeMember } = await import("@/modules/members/administration.service");

const id = () => new mongoose.Types.ObjectId();
function wedding() {
  const _id = id();
  db.weddings.push({ _id, brideName: "Riya", groomName: "Raj", weddingDate: "2031-01-01" });
  return _id;
}

function join(weddingId, role = "ADMIN") {
  const userId = id();
  const membershipId = id();
  const email = userId + "@example.invalid";
  db.users.push({ _id: userId, email, emailNormalized: email, name: "Example" });
  db.members.push({ _id: membershipId, userId, weddingId, role, joinedAt: new Date() });
  const { token, tokenHash, expiresAt } = createSession(key);
  db.sessions.push({ _id: id(), userId, tokenHash, expiresAt });
  return { userId, weddingId, membershipId, token };
}

function request(actor, method = "GET", body, headers) {
  return new NextRequest(origin + "/api/members", {
    method, body: JSON.stringify(body),
    headers: { host: "members.invalid", origin, cookie: actor ? "mmm_session=" + actor.token : "",
      "content-type": "application/json", ...headers },
  });
}

function change(actor, target, role, options = {}) {
  const membershipId = String(target.membershipId ?? target);
  const remove = role === "remove";
  const req = request(actor, remove ? "DELETE" : "PATCH", options.body ?? (remove ? undefined : { role }), options.headers);
  return (remove ? DELETE : PATCH)(req, { params: Promise.resolve({ membershipId }) });
}
const row = (person) => db.members.find((m) => m._id.equals(person.membershipId));
const version = (person) => db.weddings.find((w) => w._id.equals(person.weddingId)).__v ?? 0;
const current = async (actor) => (await (await me(request(actor))).json()).data;

async function failure(response, status, code) {
  assert.equal(response.status, status);
  const body = await response.json();
  assert.equal(body.error.code, code);
  assert.equal(body.data, undefined);
}

test("promotion and demotion change active-session permissions and return only approved fields", async () => {
  const admin = join(wedding());
  const manager = join(admin.weddingId, "MANAGER");
  for (const action of ["ADMIN", "remove"]) await failure(await change(manager, admin, action), 403, "FORBIDDEN");
  const response = await change(admin, manager, "ADMIN");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { data: { membershipId: String(manager.membershipId), role: "ADMIN" } });
  assert.equal((await current(manager)).membership.role, "ADMIN");
  assert.equal((await invitations(request(manager))).status, 200);
  assert.equal((await change(admin, manager, "MANAGER")).status, 200);
  assert.equal((await current(manager)).membership.role, "MANAGER");
  await failure(await invitations(request(manager)), 403, "FORBIDDEN");
  await failure(await change(manager, admin, "remove"), 403, "FORBIDDEN");
  assert.equal(version(admin), 2);
});

test("hard deletion keeps account, session and unrelated rows, denies next request and permits fresh membership", async () => {
  const admin = join(wedding());
  const peer = join(admin.weddingId);
  const session = await requireSession(peer.token);
  const result = await change(admin, peer, "remove");
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { success: true });
  assert.equal(row(peer), undefined);
  assert.equal(row(admin).role, "ADMIN");
  assert.ok((await requireSession(peer.token)).sessionId.equals(session.sessionId));
  const data = await current(peer);
  assert.equal(data.user.id, String(peer.userId));
  assert.equal(data.membership, null);
  assert.equal(data.wedding, null);
  await failure(await list(request(peer)), 403, "FORBIDDEN");
  await failure(await change(peer, admin, "MANAGER"), 403, "FORBIDDEN");
  await failure(await change(admin, peer, "remove"), 404, "NOT_FOUND");
  const { hasMembership, addFirstAdmin } = await import("@/modules/members/membership.repository");
  assert.equal(await hasMembership(peer.userId), false);
  const another = wedding();
  await mongoose.connection.transaction((session) => addFirstAdmin(peer.userId, another, session));
  assert.equal((await current(peer)).wedding.id, String(another));
  await failure(await change(admin, peer, "MANAGER"), 404, "NOT_FOUND");
});

test("last Admin and self-management protections apply to both operations", async () => {
  const admin = join(wedding());
  for (const action of ["MANAGER", "remove"]) await failure(await change(admin, admin, action), 409, "LAST_ADMIN");
  join(admin.weddingId);
  for (const action of ["MANAGER", "ADMIN", "remove"]) await failure(await change(admin, admin, action), 403, "FORBIDDEN");
  assert.equal(row(admin).role, "ADMIN");
  assert.equal(version(admin), 0);
});

test("rejects untrusted identity, malformed requests, stale roles, inactive and foreign targets", async () => {
  const admin = join(wedding());
  const manager = join(admin.weddingId, "MANAGER");
  const stranger = join(wedding());
  const inactive = join(admin.weddingId, "INVALID");
  for (const action of ["ADMIN", "remove"]) {
    await failure(await change(null, manager, action), 401, "UNAUTHENTICATED");
    for (const headers of [{ origin: "https://other.invalid" }, { "X-Expected-User-Id": String(stranger.userId) },
      { "X-Expected-Wedding-Id": String(stranger.weddingId) }]) {
      await failure(await change(admin, manager, action, { headers }), 403, "FORBIDDEN");
    }
    await failure(await change(admin, "bad", action), 400, "VALIDATION_ERROR");
    await failure(await change(admin, manager, action, { body: { role: "ADMIN", userId: String(admin.userId) } }), 400, "VALIDATION_ERROR");
    await failure(await change(admin, manager, action, { headers: { "X-Expected-Member-Role": "ADMIN" } }), 409, "CONFLICT");
    for (const target of [stranger, inactive, id()]) await failure(await change(admin, target, action), 404, "NOT_FOUND");
  }
  await failure(await change(admin, manager, "OWNER"), 400, "VALIDATION_ERROR");
  assert.equal(row(manager).role, "MANAGER");
  assert.equal(row(stranger).role, "ADMIN");
  db.weddings.find((w) => w._id.equals(admin.weddingId)).deletedAt = new Date();
  await failure(await change(admin, manager, "remove"), 403, "FORBIDDEN");
});

test("concurrent reciprocal demotions, removals and mixed requests always preserve one Admin", async () => {
  for (const [first, second] of [["MANAGER", "MANAGER"], ["remove", "remove"], ["remove", "MANAGER"]]) {
    const a = join(wedding());
    const b = join(a.weddingId);
    const results = await Promise.all([change(a, b, first), change(b, a, second)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 403]);
    assert.equal([row(a), row(b)].filter((member) => member?.role === "ADMIN").length, 1);
    assert.equal(version(a), 1);
  }
});

test("overlapping promotion and removal cannot silently remove a newly promoted member", async () => {
  const a = join(wedding());
  const b = join(a.weddingId);
  const target = join(a.weddingId, "MANAGER");
  const options = { headers: { "X-Expected-Member-Role": "MANAGER" } };
  const results = await Promise.all([change(a, target, "ADMIN", options), change(b, target, "remove", options)]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.ok([404, 409].includes(results.find((r) => !r.ok).status));
  assert.equal(version(a), 1);
});

test("stale guards cannot authorize a demoted, removed or rejoined Admin", async () => {
  const a = join(wedding());
  const b = join(a.weddingId);
  const target = join(a.weddingId, "MANAGER");
  const stale = await requireAdmin(await requireSession(b.token));
  await change(a, b, "MANAGER");
  await assert.rejects(changeMember(stale, String(target.membershipId), { remove: true }), ForbiddenError);
  await change(a, b, "remove");
  db.members.push({ _id: id(), userId: b.userId, weddingId: a.weddingId, role: "ADMIN" });
  await assert.rejects(changeMember(stale, String(target.membershipId), { remove: true }), ForbiddenError);
  assert.ok(row(target));
});

test("a transaction retry checks the winning Admin’s change before writing again", async (t) => {
  const a = join(wedding());
  const b = join(a.weddingId);
  const conflict = new Error("Simulated write conflict");
  t.mock.method(mongoose.connection, "transaction", async (work) => {
    await assert.rejects(transaction(async (session) => {
      await work(session);
      assert.equal(version(a), 1);
      assert.equal(row(b), undefined);
      throw conflict;
    }), (error) => error === conflict);
    // The driver's second callback sees the other transaction's committed demotion.
    row(a).role = "MANAGER";
    return transaction(work);
  });
  await failure(await change(a, b, "remove"), 403, "FORBIDDEN");
  assert.equal(row(b).role, "ADMIN");
  assert.equal(version(a), 0);
});

test("failure after update or deletion rolls back the membership and shared version", async (t) => {
  const a = join(wedding());
  const b = join(a.weddingId, "MANAGER");
  t.mock.method(mongoose.connection, "transaction", (work) => transaction(async (session) => {
    await work(session);
    throw new Error("Simulated commit failure");
  }));
  for (const action of ["ADMIN", "remove"]) {
    await failure(await change(a, b, action), 503, "INTERNAL_ERROR");
    assert.equal(row(b).role, "MANAGER");
    assert.equal(version(a), 0);
  }
});
