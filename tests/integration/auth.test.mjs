import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import "./register-source.mjs";
import { withPageToken } from "./page-runtime.mjs";
import { test } from "node:test";
import mongoose from "mongoose";

const { POST } = await import("@/app/api/auth/signup/route");
const { POST: login } = await import("@/app/api/auth/login/route");
const { hashPassword } = await import("@/server/auth/password");
const { User } = await import("@/modules/auth/user.model");
const { Session } = await import("@/modules/auth/session.model");
const { NextRequest } = await import("next/server");
const { GET: me } = await import("@/app/api/auth/me/route");
const { GET: listMembers } = await import("@/app/api/members/route");
const { POST: logout } = await import("@/app/api/auth/logout/route");
const { resolveSession } = await import("@/modules/auth/session.service");
const { getMembershipContext } = await import("@/modules/members/membership.service");
const { createSession } = await import("@/server/auth/session");
const { authPath, postAuthDestination } = await import("@/modules/auth/navigation");
const { accessFailure, requireAdmin, requireApiSession, requireWeddingMember } = await import("@/server/auth/authorization");
const { guardAuthPage, getPageSession, requirePageSession, requireWeddingPage, requireWorkspace } = await import("@/server/auth/current-user");
const origin = "https://test.invalid";
process.env.NEXT_PUBLIC_APP_URL = origin;
process.env.MONGODB_URI = "mongodb://test.invalid/signup_test";
process.env.SESSION_HMAC_KEY = randomBytes(32).toString("hex");
process.env.NODE_ENV = "production";

const valid = { name: "  Test User ", email: " Example@TEST.invalid ", password: "a long test passphrase" };

function post(input, headers = {}, handler = POST) {
  const path = handler === login ? "/api/auth/login" : "/api/auth/signup";
  return handler(new Request(origin + path, {
    method: "POST",
    headers: { origin, host: "test.invalid", "content-type": "application/json", ...headers },
    body: typeof input === "string" ? input : JSON.stringify(input),
  }));
}

test("rejects foreign requests and invalid bodies before database access", async (t) => {
  const connect = t.mock.method(mongoose, "connect", () => { throw new Error("Unexpected connection"); });
  for (const headers of [{ origin: "https://other.invalid" }, { host: "other.invalid" }, { origin: "null" }]) {
    assert.equal((await post(valid, headers)).status, 403);
  }
  for (const input of ["{", "x".repeat(8193), { ...valid, role: "Admin" },
    { ...valid, email: "bad" }, { ...valid, name: " " }, { ...valid, password: "short" }]) {
    const response = await post(input);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
    assert.equal(response.headers.has("set-cookie"), false);
  }
  assert.equal(connect.mock.callCount(), 0);
});

test("creates the account and session together and exposes only the public fields", async (t) => {
  t.mock.method(mongoose, "connect", async () => mongoose);
  const transaction = {};
  t.mock.method(mongoose.connection, "transaction", (work) => work(transaction));
  t.mock.method(User, "init", async () => {});
  t.mock.method(Session, "init", async () => {});
  const lookup = t.mock.method(User, "exists", async () => false);
  const users = t.mock.method(User.prototype, "save", async function () { return this; });
  const sessions = t.mock.method(Session.prototype, "save", async function () { return this; });

  const response = await post(valid);
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const user = users.mock.calls[0].this;
  const session = sessions.mock.calls[0].this;
  for (const save of [users, sessions]) assert.equal(save.mock.calls[0].arguments[0].session, transaction);
  assert.equal(user.emailNormalized, "example@test.invalid");
  assert.ok(user.passwordHash.startsWith("scrypt$") && !user.passwordHash.includes(valid.password));
  assert.equal(user._id.toString(), session.userId.toString());
  assert.deepEqual(await response.json(), { data: {
    user: { id: user._id.toString(), name: "Test User", email: "Example@TEST.invalid" },
    hasWedding: false,
  } });

  const cookie = response.headers.get("set-cookie");
  for (const flag of ["HttpOnly", "Secure", "Path=/", "SameSite=lax", "Expires="]) {
    assert.ok(cookie.toLowerCase().includes(flag.toLowerCase()));
  }
  const token = /^mmm_session=([\w-]{43});/.exec(cookie)?.[1];
  assert.ok(token && token !== session.tokenHash && session.tokenHash.length === 64);
  mockSessionQueries(t, [session], [user]);
  assert.ok((await resolveSession(token)).userId.equals(user._id));
  assert.equal(await resolveSession(undefined), null);
  assert.equal(await resolveSession("x".repeat(43)), null);
  session.expiresAt = new Date(0);
  assert.equal(await resolveSession(token), null);

  lookup.mock.mockImplementationOnce(async () => true);
  const duplicate = await post({ ...valid, email: "example@test.invalid" });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error.code, "EMAIL_ALREADY_EXISTS");
  assert.equal(users.mock.callCount(), 1);

  users.mock.mockImplementationOnce(async () => {
    throw Object.assign(new Error("duplicate"), { code: 11000, keyPattern: { emailNormalized: 1 } });
  });
  assert.equal((await post(valid)).status, 409);
  assert.equal(sessions.mock.callCount(), 1);

  sessions.mock.mockImplementationOnce(async () => { throw new Error("private database detail"); });
  const failed = await post(valid);
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.has("set-cookie"), false);
  assert.ok(!(await failed.text()).includes("private database detail"));
});

test("throttles repeated signups for the same normalized email", async (t) => {
  t.mock.method(mongoose, "connect", async () => mongoose);
  t.mock.method(User, "exists", async () => true);
  const input = { ...valid, email: "repeat@test.invalid" };
  for (let i = 0; i < 5; i++) assert.equal((await post(input)).status, 409);
  assert.equal((await post({ ...input, email: input.email.toUpperCase() })).status, 429);
});

function signIn(input, headers) {
  return post(input, headers, login);
}

const credentials = { email: " Login@Example.invalid ", password: "  a test password with spaces  " };

test("login rejects foreign origins and malformed or extra fields before persistence", async (t) => {
  const connect = t.mock.method(mongoose, "connect", async () => mongoose);
  assert.equal((await signIn(credentials, { origin: "https://foreign.invalid" })).status, 403);
  for (const input of ["{", { ...credentials, password: "" }, { ...credentials, email: "bad" },
    { ...credentials, name: "Unexpected" }, { ...credentials, password: "a".repeat(129) }]) {
    const response = await signIn(input);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
    assert.equal(response.headers.has("set-cookie"), false);
  }
  assert.equal(connect.mock.callCount(), 0);
});

async function mockLogin(t) {
  const account = new User({
    name: "Test Account", email: credentials.email.trim(), emailNormalized: "login@example.invalid",
    passwordHash: await hashPassword(credentials.password),
  });
  t.mock.method(mongoose, "connect", async () => mongoose);
  t.mock.method(Session, "init", async () => {});
  const save = t.mock.method(Session.prototype, "save", async function () { return this; });
  t.mock.method(mongoose.connection, "transaction", (work) => work({}));
  t.mock.method(User, "updateOne", async (filter) => ({
    matchedCount: filter._id.equals(account._id) && filter.passwordHash === account.passwordHash ? 1 : 0,
  }));
  t.mock.method(User, "findOne", (filter) => {
    const query = User.find();
    query.exec = async () => {
      assert.equal(query.projection()["+passwordHash"], 1);
      return filter.emailNormalized === account.emailNormalized ? account.toObject() : null;
    };
    return query;
  });
  return { account, save };
}

test("login rejects unknown accounts and incorrect passwords identically without a session", async (t) => {
  const { save } = await mockLogin(t);
  for (const input of [
    { ...credentials, password: credentials.password.trim() },
    { ...credentials, email: "absent@example.invalid" },
  ]) {
    const response = await signIn(input);
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      error: { code: "UNAUTHENTICATED", message: "Invalid email or password." },
    });
    assert.equal(response.headers.has("set-cookie"), false);
  }
  assert.equal(save.mock.callCount(), 0);
});

test("login verifies a Signup hash and issues fresh sessions with a safe user projection", async (t) => {
  const { account, save } = await mockLogin(t);
  let hasWedding = false;
  const { members, weddings, reads } = mockWeddingReads(t);
  const wedding = { _id: new mongoose.Types.ObjectId() };
  weddings.push(wedding);
  const tokens = new Set();
  for (hasWedding of [false, true]) {
    if (hasWedding) members.push({ userId: account._id, weddingId: wedding._id, role: "ADMIN" });
    const response = await signIn(credentials);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), { data: {
      user: { id: account._id.toString(), name: account.name, email: account.email }, hasWedding,
    } });
    const cookie = response.headers.get("set-cookie");
    assert.ok(["HttpOnly", "Secure", "Path=/", "SameSite=lax"].every((flag) => cookie.includes(flag)));
    const token = /^mmm_session=([\w-]{43});/.exec(cookie)?.[1];
    const session = save.mock.calls.at(-1).this;
    assert.ok(token && session.tokenHash !== token && session.userId.equals(account._id));
    tokens.add(token);
  }
  assert.equal(tokens.size, 2);
  assert.deepEqual(reads, [
    ["wedding_memberships", { _id: 0, weddingId: 1, role: 1 }],
    ["wedding_memberships", { _id: 0, weddingId: 1, role: 1 }],
    ["weddings", { _id: 1 }],
  ]);
  save.mock.mockImplementationOnce(async () => { throw new Error("private persistence detail"); });
  const failed = await signIn(credentials);
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.has("set-cookie"), false);
  assert.ok(!(await failed.text()).includes("private persistence detail"));
});

test("login throttles per normalized address independently of Signup", async (t) => {
  const lookup = t.mock.method(mongoose, "connect", async () => { throw new Error("offline"); });
  const input = { ...credentials, email: "repeat@test.invalid" };
  for (let i = 0; i < 5; i++) assert.equal((await signIn(input)).status, 503);
  assert.equal((await signIn({ ...input, email: input.email.toUpperCase() })).status, 429);
  assert.equal(lookup.mock.callCount(), 5);
});

function sessionRequest(token, { method = "GET", headers, body, search = "" } = {}) {
  const path = method === "GET" ? "/api/auth/me" : "/api/auth/logout";
  return new NextRequest(origin + path + search, {
    method,
    headers: {
      origin, host: "test.invalid",
      ...(token ? { cookie: "mmm_session=" + token } : {}),
      ...headers,
    },
    body,
  });
}

function mockSessionQueries(t, sessions, users) {
  const query = (result) => ({ lean: () => ({ exec: async () => result }) });
  t.mock.method(Session, "findOne", ({ tokenHash, expiresAt }) =>
    query(sessions.find((s) => s.tokenHash === tokenHash && s.expiresAt > expiresAt.$gt)));
  t.mock.method(User, "findById", (id) => query(users.find((u) => u._id.equals(id))));
  return t.mock.method(Session, "deleteOne", async ({ _id, userId, expiresAt }) => {
    const index = sessions.findIndex((s) =>
      s._id.equals(_id) && s.userId.equals(userId) && s.expiresAt > expiresAt.$gt);
    if (index < 0) return { deletedCount: 0 };
    sessions.splice(index, 1);
    return { deletedCount: 1 };
  });
}

function mockWeddingReads(t, users = []) {
  const members = [];
  const weddings = [];
  const reads = [];
  const aggregate = t.mock.fn((pipeline) => ({
    toArray: async () => {
      const { weddingId, role } = pipeline[0].$match;
      return members.filter((row) => row.weddingId.equals(weddingId) && role.$in.includes(row.role))
        .map((row) => ({ ...row, user: users.find((u) => u._id.equals(row.userId)) }))
        .filter((row) => row.user);
    },
  }));
  t.mock.method(mongoose.connection, "collection", (name) => {
    if (name === "wedding_memberships") {
      return { aggregate, findOne: async ({ userId }, { projection }) => {
        reads.push([name, projection]);
        return members.find((m) => m.userId.equals(userId)) ?? null;
      } };
    }
    assert.equal(name, "weddings");
    return { findOne: async (filter, { projection }) => {
      reads.push([name, projection]);
      assert.equal(filter.deletedAt, null);
      return weddings.find((w) => w._id.equals(filter._id) && !w.deletedAt) ?? null;
    } };
  });
  return { members, weddings, reads, aggregate };
}

function sessionFixtures(t) {
  t.mock.method(mongoose, "connect", async () => mongoose);
  const user = { _id: new mongoose.Types.ObjectId(), name: "Test", email: "me@example.invalid", passwordHash: "private" };
  const users = [user];
  const sessions = [];
  function issue() {
    const { token, tokenHash, expiresAt } = createSession(Buffer.from(process.env.SESSION_HMAC_KEY, "hex"));
    sessions.push({ _id: new mongoose.Types.ObjectId(), userId: user._id, tokenHash, expiresAt });
    return token;
  }
  const token = issue();
  const remove = mockSessionQueries(t, sessions, users);
  return { user, users, sessions, issue, token, remove, ...mockWeddingReads(t, users) };
}

test("authorization, current user and celebration request only their scoped fields", async (t) => {
  const { user, members, weddings, reads, token } = sessionFixtures(t);
  const weddingId = new mongoose.Types.ObjectId();
  members.push({ _id: new mongoose.Types.ObjectId(), userId: user._id, weddingId, role: "ADMIN" });
  weddings.push({ _id: weddingId });
  await requireWeddingMember(await requireApiSession(sessionRequest(token)));
  assert.equal((await me(sessionRequest(token))).status, 200);
  assert.equal((await getMembershipContext(user._id, "overview")).status, "active");
  const member = { _id: 0, weddingId: 1, role: 1 };
  const summary = { _id: 0, brideName: 1, groomName: 1, weddingDate: 1 };
  assert.deepEqual(reads, [
    ["wedding_memberships", { ...member, _id: 1 }],
    ["weddings", { _id: 1 }],
    ["wedding_memberships", member],
    ["weddings", summary],
    ["wedding_memberships", member],
    ["weddings", {
      ...summary, title: 1, description: 1, timeZone: 1, "location.formattedAddress": 1, "location.city": 1,
    }],
  ]);
});

test("missing, malformed and archived memberships fail closed without a second membership lookup", async (t) => {
  const { user, members, weddings, reads } = sessionFixtures(t);
  const lookup = () => getMembershipContext(user._id, "overview");
  assert.deepEqual(await lookup(), { status: "none" });
  const weddingId = new mongoose.Types.ObjectId();
  const member = { userId: user._id, weddingId, role: "INVALID" };
  members.push(member);
  assert.deepEqual(await lookup(), { status: "unavailable" });
  member.role = "ADMIN";
  member.weddingId = weddingId.toString();
  assert.deepEqual(await lookup(), { status: "unavailable" });
  member.weddingId = weddingId;
  weddings.push({ _id: weddingId, deletedAt: new Date() });
  assert.deepEqual(await lookup(), { status: "unavailable" });
  assert.deepEqual(reads.map(([name]) => name), [
    "wedding_memberships", "wedding_memberships", "wedding_memberships", "wedding_memberships", "weddings",
  ]);
});

test("me returns the signed-in user and only their current, active wedding", async (t) => {
  const { user, members, weddings, token } = sessionFixtures(t);
  const expectedUser = { id: user._id.toString(), name: user.name, email: user.email };
  const read = async () => {
    const response = await me(sessionRequest(token));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    return (await response.json()).data;
  };
  const foreignId = new mongoose.Types.ObjectId();
  members.push({ userId: new mongoose.Types.ObjectId(), role: "ADMIN", weddingId: foreignId });
  weddings.push({ _id: foreignId, brideName: "Other" });
  const empty = { user: expectedUser, membership: null, wedding: null };
  assert.deepEqual(await read(), empty);
  const wedding = {
    _id: new mongoose.Types.ObjectId(), brideName: "A", groomName: "B", weddingDate: "2030-02-12",
    gallery: { privateField: true },
  };
  weddings.push(wedding);
  const member = { userId: user._id, weddingId: wedding._id, role: "MANAGER" };
  members.push(member);
  for (const role of ["MANAGER", "ADMIN"]) {
    member.role = role;
    assert.deepEqual(await read(), {
      user: expectedUser, membership: { role },
      wedding: { id: wedding._id.toString(), brideName: "A", groomName: "B", weddingDate: "2030-02-12" },
    });
  }
  wedding.deletedAt = new Date();
  assert.deepEqual(await read(), empty);
  wedding.deletedAt = null;
  members.pop();
  assert.deepEqual(await read(), empty);
});

test("missing, malformed, unknown, expired and orphaned sessions fail closed", async (t) => {
  const { token, sessions, users, remove } = sessionFixtures(t);
  sessions[0].expiresAt = new Date(Date.now() - 1);
  for (const value of [undefined, "invalid", "x".repeat(43), token]) {
    const response = await me(sessionRequest(value));
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "UNAUTHENTICATED");
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const result = await logout(sessionRequest(value, { method: "POST" }));
    assert.equal(result.status, 401);
    if (value) assert.ok(result.headers.get("set-cookie").includes("Max-Age=0"));
  }
  assert.equal(sessions.length, 1);
  sessions[0].expiresAt = new Date(Date.now() + 30000);
  users.pop();
  assert.equal((await me(sessionRequest(token))).status, 401);
  assert.equal(remove.mock.callCount(), 0);
});

test("logout validates origin, rejects caller IDs and invalidates only the requesting session", async (t) => {
  const { token, issue, sessions } = sessionFixtures(t);
  const second = issue();
  const request = (options) => sessionRequest(token, { method: "POST", ...options });
  for (const headers of [{ origin: "https://other.invalid" }, { host: "other.invalid" }]) {
    const response = await logout(request({ headers }));
    assert.equal(response.status, 403);
    assert.equal(response.headers.has("set-cookie"), false);
  }
  assert.equal((await me(sessionRequest(token, { search: "?userId=other" }))).status, 400);
  assert.equal((await logout(request({
    headers: { "content-type": "application/json" }, body: '{"sessionId":"other"}',
  }))).status, 400);
  assert.equal(sessions.length, 2);
  const result = await logout(request());
  assert.equal(result.status, 200);
  assert.deepEqual(await result.json(), { success: true });
  const cookie = result.headers.get("set-cookie");
  assert.ok(["mmm_session=;", "Path=/", "HttpOnly", "Secure", "SameSite=lax", "Max-Age=0"].every((key) => cookie.includes(key)));
  assert.equal((await me(sessionRequest(token))).status, 401);
  assert.equal((await logout(request())).status, 401);
  assert.equal((await me(sessionRequest(second))).status, 200);
  assert.equal(sessions.length, 1);
});

test("logout keeps the cookie on database failure and rejects a concurrent revocation", async (t) => {
  const { token, remove } = sessionFixtures(t);
  const request = () => sessionRequest(token, { method: "POST" });
  remove.mock.mockImplementationOnce(async () => { throw new Error("private detail"); });
  const failed = await logout(request());
  assert.equal(failed.status, 503);
  assert.equal(failed.headers.has("set-cookie"), false);
  assert.ok(!(await failed.text()).includes("private detail"));
  remove.mock.mockImplementationOnce(async () => ({ deletedCount: 0 }));
  assert.equal((await logout(request())).status, 401);
});

test("redirects only retain known destinations and never forward private parameters", () => {
  for (const path of ["/create-wedding", "/celebration", "/app/settings/members"]) assert.equal(postAuthDestination(path), path);
  for (const value of [undefined, null, ["/#workspace", "/"], "//example.invalid", "/\\example.invalid",
    "https://example.invalid", "javascript:alert(1)", "/%2Fexample.invalid", "%252F%252Fexample.invalid",
    "/login", "/signup", "/forgot-password", "/reset-password", "/api/auth/me", "/app", "/create-wedding?role=ADMIN",
    "/invite/example", "/?token=example", "/#workspace\n", "/#unknown"]) {
    assert.equal(postAuthDestination(value), "/");
  }
  assert.equal(authPath("login", postAuthDestination("/login")), "/login");
  assert.equal(authPath("signup", postAuthDestination("/#workspace")), "/signup?next=%2F%23workspace");
});

test("anonymous, invalid and expired sessions can sign in but cannot render private pages", async (t) => {
  const { token, sessions } = sessionFixtures(t);
  sessions[0].expiresAt = new Date(0);
  for (const value of [undefined, "invalid", "x".repeat(43), token]) {
    await withPageToken(value, async () => {
      assert.deepEqual(await getPageSession(), { status: "anonymous" });
      assert.equal(await guardAuthPage("/#workspace"), "/#workspace");
      await assert.rejects(requirePageSession("/#workspace"), { destination: "/login?next=%2F%23workspace" });
      await assert.rejects(requireWeddingPage("//example.invalid"), { destination: "/login" });
    });
    await assert.rejects(requireApiSession(sessionRequest(value)), (error) => accessFailure(error)?.status === 401);
  }
});

test("signed-in accounts can access pre-membership pages and bypass both auth forms", async (t) => {
  const { user, token, sessions } = sessionFixtures(t);
  await withPageToken(token, async () => {
    assert.deepEqual(await getPageSession(), {
      status: "authenticated", name: user.name, expiresAt: sessions[0].expiresAt.getTime(),
    });
    await assert.rejects(guardAuthPage("/login"), { destination: "/" });
    await assert.rejects(guardAuthPage(undefined), { destination: "/create-wedding" });
    await assert.rejects(guardAuthPage("/#features"), { destination: "/#features" });
    assert.ok((await requirePageSession()).userId.equals(user._id));
    await assert.rejects(requireWeddingPage("/"), { destination: "/" });
  });
});

test("member and admin permissions are scoped and rechecked on removal, role changes and deletion", async (t) => {
  const { token, user, members, weddings } = sessionFixtures(t);
  const id = () => new mongoose.Types.ObjectId();
  const foreign = { _id: id(), weddingId: id(), userId: id(), role: "ADMIN" };
  const member = { _id: id(), weddingId: id(), userId: user._id, role: "MANAGER" };
  members.push(foreign, member);
  const own = { _id: member.weddingId };
  weddings.push({ _id: foreign.weddingId }, own);
  const session = await requireApiSession(sessionRequest(token, {
    headers: { "x-role": "ADMIN", "x-wedding-id": foreign.weddingId.toString() },
  }));
  const denied = (error) => accessFailure(error)?.status === 403;
  assert.deepEqual(await requireWeddingMember(session), {
    membershipId: member._id, userId: user._id, role: "MANAGER", weddingId: own._id,
  });
  await assert.rejects(requireAdmin(session), denied);
  await assert.rejects(withPageToken(token, () => requireWeddingPage("/", "admin")), { destination: "/" });
  member.role = "ADMIN";
  assert.equal((await requireAdmin(session)).role, "ADMIN");
  assert.ok((await withPageToken(token, () => requireWeddingPage("/", "admin"))).weddingId.equals(own._id));
  own.deletedAt = new Date();
  await assert.rejects(requireWeddingMember(session), denied);
  own.deletedAt = null;
  members.pop();
  await assert.rejects(requireWeddingMember(session), denied);
  assert.equal((await me(sessionRequest(token))).status, 200);
  t.mock.method(mongoose.connection, "collection", () => { throw new Error("private detail"); });
  await assert.rejects(withPageToken(token, () => requireWeddingPage("/")), {
    message: "Wedding access is temporarily unavailable.",
  });
});

test("database outages fail closed without login loops or private errors", async (t) => {
  t.mock.method(mongoose, "connect", async () => { throw new Error("private detail"); });
  const token = "a".repeat(43);
  await withPageToken(token, async () => {
    assert.deepEqual(await getPageSession(), { status: "unavailable" });
    assert.equal(await guardAuthPage("/"), null);
    await assert.rejects(requirePageSession(), { message: "Authentication is temporarily unavailable." });
  });
  const response = await me(sessionRequest(token));
  assert.equal(response.status, 503);
  assert.ok(!response.headers.has("location") && !(await response.text()).includes("private detail"));
});

function memberRequest(token, search = "", headers = {}) {
  return new NextRequest(origin + "/api/members" + search, {
    headers: { ...headers, ...(token ? { cookie: "mmm_session=" + token } : {}) },
  });
}

test("Admin and Manager see only their own wedding through a single projected member lookup", async (t) => {
  const { user, users, members, weddings, aggregate, token } = sessionFixtures(t);
  const id = () => new mongoose.Types.ObjectId();
  const weddingId = id();
  const other = id();
  weddings.push({ _id: weddingId }, { _id: other });
  const peer = { _id: id(), name: "Peer", email: "peer@example.invalid", passwordHash: "excluded" };
  users.push(peer, { ...peer, _id: id(), name: "Foreign" });
  const joinedAt = new Date();
  members.push(
    { _id: id(), userId: user._id, weddingId, role: "ADMIN", joinedAt },
    { _id: id(), userId: peer._id, weddingId, role: "MANAGER", joinedAt },
    { _id: id(), userId: users[2]._id, weddingId: other, role: "ADMIN", joinedAt },
    { _id: id(), userId: id(), weddingId, role: "MANAGER", joinedAt },
  );
  for (const role of ["ADMIN", "MANAGER"]) {
    members[0].role = role;
    const response = await listMembers(memberRequest(token, "", { "x-wedding-id": other.toString(), "x-role": "ADMIN" }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await response.json(), {
      data: members.slice(0, 2).map((row, i) => ({
        membershipId: row._id.toString(), role: row.role, joinedAt: joinedAt.toISOString(),
        user: { id: users[i]._id.toString(), name: users[i].name, email: users[i].email },
      })),
    });
    const scope = await withPageToken(token, requireWorkspace);
    assert.equal(scope.member.role, role);
    assert.ok(scope.member.weddingId.equals(weddingId));
  }
  assert.equal((await listMembers(memberRequest(token, "?weddingId=" + other))).status, 400);
  assert.equal(aggregate.mock.callCount(), 2);
  const [pipeline] = aggregate.mock.calls[0].arguments;
  assert.ok(pipeline[0].$match.weddingId.equals(weddingId));
  assert.deepEqual(pipeline.find((stage) => stage.$lookup).$lookup, {
    from: "users", localField: "userId", foreignField: "_id",
    pipeline: [{ $project: { _id: 1, name: 1, email: 1 } }], as: "user",
  });
  assert.deepEqual(pipeline.at(-1).$project, { _id: 1, role: 1, joinedAt: 1, user: 1 });
  aggregate.mock.mockImplementationOnce(() => { throw new Error("private data"); });
  const failed = await listMembers(memberRequest(token));
  assert.equal(failed.status, 503);
  assert.ok(!(await failed.text()).includes("private data"));
});

test("missing, invalid and expired sessions never reach the member list", async (t) => {
  const { token, sessions, aggregate, reads } = sessionFixtures(t);
  sessions[0].expiresAt = new Date(0);
  for (const cookie of [undefined, "malformed", "x".repeat(43), token]) {
    const response = await listMembers(memberRequest(cookie));
    assert.equal(response.status, 401);
    assert.equal((await response.json()).error.code, "UNAUTHENTICATED");
    await assert.rejects(withPageToken(cookie, requireWorkspace), { destination: "/login?next=%2Fapp%2Fsettings%2Fmembers" });
  }
  assert.equal(aggregate.mock.callCount(), 0);
  assert.deepEqual(reads, []);
});

test("absent, orphaned, archived, invalid and removed memberships cannot list members", async (t) => {
  const { token, user, members, weddings, aggregate } = sessionFixtures(t);
  async function denied(destination) {
    const response = await listMembers(memberRequest(token));
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "FORBIDDEN");
    await assert.rejects(withPageToken(token, requireWorkspace), { destination });
  }
  await denied("/create-wedding");
  const weddingId = new mongoose.Types.ObjectId();
  members.push({ _id: new mongoose.Types.ObjectId(), userId: user._id, weddingId, role: "MANAGER" });
  await denied("/celebration");
  weddings.push({ _id: weddingId, deletedAt: new Date() });
  await denied("/celebration");
  weddings[0].deletedAt = null;
  members[0].role = "GUEST";
  await denied("/celebration");
  members.pop();
  await denied("/create-wedding");
  assert.equal(aggregate.mock.callCount(), 0);
});
