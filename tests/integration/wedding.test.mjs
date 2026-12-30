import assert from "node:assert/strict";
import { createDecipheriv, createHash, randomBytes } from "node:crypto";
import { test } from "node:test";
import mongoose from "mongoose";
import "./register-source.mjs";
import { installRecoveryDatabase } from "./recovery-database.mjs";

const origin = "https://wedding.invalid";
const key = randomBytes(32);
Object.assign(process.env, {
  NODE_ENV: "test", NEXT_PUBLIC_APP_URL: origin,
  MONGODB_URI: "mongodb://127.0.0.1:1/isolated",
  SESSION_HMAC_KEY: randomBytes(32).toString("hex"),
  GALLERY_TOKEN_ENCRYPTION_KEY: key.toString("hex"),
});

const db = installRecoveryDatabase();
const { NextRequest } = await import("next/server");
const { POST } = await import("@/app/api/wedding/route");
const { GET: me } = await import("@/app/api/auth/me/route");
const { Wedding } = await import("@/modules/wedding/wedding.model");
const { WeddingMembership } = await import("@/modules/members/wedding-membership.model");
const { createSession, SESSION_COOKIE } = await import("@/server/auth/session");
const { countdown, formatWeddingDate, nextWeddingMidnight } = await import("@/modules/wedding/wedding-date");

const input = {
  brideName: "  Mira ", groomName: "Kiran", weddingDate: "2028-02-29",
  title: "Our celebration", description: "A small garden ceremony",
  location: { formattedAddress: "Surat, Gujarat" },
};

const formOwners = new Map();

function account(expired = false) {
  const userId = new mongoose.Types.ObjectId();
  const { token, tokenHash, expiresAt } = createSession(Buffer.from(process.env.SESSION_HMAC_KEY, "hex"));
  db.users.push({ _id: userId, name: "Test" });
  db.sessions.push({ _id: new mongoose.Types.ObjectId(), userId, tokenHash, expiresAt: expired ? new Date(0) : expiresAt });
  formOwners.set(token, userId.toHexString());
  return { userId, token };
}

function request(token, body = input, source = origin) {
  return new NextRequest(origin + "/api/wedding", {
    method: "POST",
    headers: {
      origin: source, host: "wedding.invalid", "content-type": "application/json",
      cookie: token ? SESSION_COOKIE + "=" + token : "",
      "X-Expected-User-Id": formOwners.get(token) ?? "",
    },
    body: JSON.stringify(body),
  });
}

test("wedding creation requires an active session, own origin and validated input", async () => {
  for (const token of [undefined, "bad", account(true).token]) {
    assert.equal((await POST(request(token))).status, 401);
  }
  const { token } = account();
  assert.equal((await POST(request(token, input, "https://foreign.invalid"))).status, 403);
  for (const change of [
    { brideName: " " }, { weddingDate: "2027-02-29" }, { location: {} },
    { location: { city: "City", longitude: 181 } }, { timeZone: "Invalid/Zone" },
    { role: "ADMIN" }, { createdByUserId: "other" }, { gallery: {} }, { description: "a".repeat(17000) },
  ]) {
    const response = await POST(request(token, { ...input, ...change }));
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, "VALIDATION_ERROR");
  }
  assert.equal(db.weddings.length, 0);
});

test("a stale wedding form cannot write under a replacement account", async () => {
  const original = account();
  const replacement = account();
  for (const owner of [original.userId.toHexString(), null]) {
    const stale = request(replacement.token);
    if (owner) stale.headers.set("X-Expected-User-Id", owner);
    else stale.headers.delete("X-Expected-User-Id");
    const response = await POST(stale);
    assert.equal(response.status, 403);
    assert.equal((await response.json()).error.code, "FORBIDDEN");
  }
  assert.equal(db.weddings.length, 0);
  assert.equal(db.members.length, 0);
});

test("wedding creation assigns the first Admin, keeps sharing private and scopes current user", async () => {
  const { userId, token } = account();
  const response = await POST(request(token));
  assert.equal(response.status, 201);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  const wedding = db.weddings.at(-1);
  const member = db.members.at(-1);
  assert.deepEqual(await response.json(), { data: {
    id: String(wedding._id), brideName: "Mira", groomName: "Kiran", weddingDate: input.weddingDate,
    website: { slug: "mira-kiran-29022028" },
  } });
  assert.ok(wedding.createdByUserId.equals(userId) && member.userId.equals(userId));
  assert.ok(member.weddingId.equals(wedding._id));
  assert.equal(member.role, "ADMIN");
  assert.equal(wedding.timeZone, "Asia/Kolkata");
  assert.equal(wedding.gallery.isEnabled, false);
  assert.equal(wedding.gallery.guestUploadsEnabled, false);
  assert.equal(wedding.website.isPublished, false);
  const [version, iv, payload, tag] = wedding.gallery.encryptedToken.split(".");
  assert.equal(version, "v1");
  function unseal(id) {
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(String(id)));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(payload, "base64url")), decipher.final()]);
  }
  assert.ok(createHash("sha256").update(unseal(wedding._id)).digest("hex") === wedding.gallery.tokenHash);
  assert.throws(() => unseal(new mongoose.Types.ObjectId()));
  const current = (await (await me(request(token))).json()).data;
  assert.equal(current.membership.role, "ADMIN");
  assert.equal(current.wedding.id, String(wedding._id));
  assert.ok(!("gallery" in current.wedding));
  assert.equal((await (await me(request(account().token))).json()).data.wedding, null);
  const duplicate = await POST(request(token));
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).error.code, "ALREADY_HAS_WEDDING");
  assert.equal(db.weddings.length, 1);
  assert.equal(db.members.length, 1);
});

test("unique indexes cover membership, slug and gallery hash", () => {
  const unique = (model, name) => model.schema.indexes().some(([fields, options]) =>
    options.unique && Object.keys(fields).join(",") === name);
  assert.ok(unique(WeddingMembership, "userId"));
  assert.ok(unique(WeddingMembership, "weddingId,userId"));
  assert.ok(unique(Wedding, "website.slug"));
  assert.ok(unique(Wedding, "gallery.tokenHash"));
  for (const field of ["tokenHash", "encryptedToken"]) {
    assert.equal(Wedding.schema.path("gallery." + field).options.select, false);
  }
});

test("same names and date for independent accounts get distinct stable slugs", async () => {
  const details = { ...input, groomName: "Dev", timeZone: "Asia/Dubai" };
  for (const suffix of ["", "-2"]) {
    const response = await POST(request(account().token, details));
    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.website.slug, "mira-dev-29022028" + suffix);
  }
  assert.equal(db.weddings.at(-1).timeZone, "Asia/Dubai");
  assert.ok(db.weddings.at(-1).gallery.tokenHash !== db.weddings.at(-2).gallery.tokenHash);
});

test("Admin insert failures and a simulated concurrent membership conflict abort the wedding", async (t) => {
  const { token } = account();
  const before = [db.weddings.length, db.members.length];
  const save = t.mock.method(WeddingMembership.prototype, "save", async () => { throw new Error("private detail"); });
  const response = await POST(request(token));
  assert.equal(response.status, 503);
  assert.ok(!(await response.text()).includes("private detail"));
  save.mock.mockImplementationOnce(async () => {
    throw Object.assign(new Error("Duplicate"), { code: 11000, keyPattern: { userId: 1 } });
  });
  assert.equal((await POST(request(token))).status, 409);
  assert.equal(save.mock.callCount(), 2);
  assert.deepEqual([db.weddings.length, db.members.length], before);
});

test("missing or reused encryption keys fail closed", async () => {
  const before = db.weddings.length;
  try {
    for (const value of ["", process.env.SESSION_HMAC_KEY]) {
      process.env.GALLERY_TOKEN_ENCRYPTION_KEY = value;
      assert.equal((await POST(request(account().token))).status, 503);
    }
  } finally {
    process.env.GALLERY_TOKEN_ENCRYPTION_KEY = key.toString("hex");
  }
  assert.equal(db.weddings.length, before);
});

test("next local date boundary follows half-hour offsets, short and long days and skipped midnight", () => {
  for (const [zone, start, next] of [
    ["Asia/Kolkata", "2028-02-28T18:29:59.999Z", "2028-02-28T18:30:00Z"],
    ["America/New_York", "2027-03-14T05:00:00Z", "2027-03-15T04:00:00Z"],
    ["America/New_York", "2027-11-07T04:00:00Z", "2027-11-08T05:00:00Z"],
    ["America/Sao_Paulo", "2018-11-03T13:00:00Z", "2018-11-04T03:00:00Z"],
  ]) {
    assert.equal(nextWeddingMidnight(zone, Date.parse(start)), Date.parse(next));
  }
});

test("date-only countdown handles local midnight, leap days and daylight saving", () => {
  const now = Date.parse("2028-02-28T18:30:00Z");
  assert.equal(countdown("2028-02-29", "Asia/Kolkata", now), "Wedding day!");
  assert.equal(countdown("2028-02-29", "Asia/Kolkata", now - 1), "1 Day to Go");
  assert.equal(countdown("2028-02-29", "Asia/Kolkata", nextWeddingMidnight("Asia/Kolkata", now)), "1 Day Ago");
  assert.equal(countdown("2028-02-29", "America/New_York", now), "1 Day to Go");
  assert.equal(countdown("2028-02-27", "Asia/Kolkata", now), "2 Days Ago");
  assert.equal(countdown("2027-03-15", "America/New_York", Date.parse("2027-03-14T05:00:00Z")), "1 Day to Go");
  assert.equal(formatWeddingDate("2028-02-29"), "29 February 2028");
});
