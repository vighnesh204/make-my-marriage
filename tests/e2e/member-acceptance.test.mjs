// Run separately with node --test --test-force-exit and an existing PLAYWRIGHT_CORE_PATH.
// Use Next development mode for the private in-memory mailbox. No public preview endpoint.
import assert from "node:assert/strict";
import { createHmac, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { test } from "node:test";
import mongoose from "mongoose";
import { installRecoveryDatabase } from "../integration/recovery-database.mjs";

const driver = process.env.PLAYWRIGHT_CORE_PATH;
const origin = "http://127.0.0.1:3167";
const review = "/member-invitations";

async function checkLayout(page, screen) {
  const viewport = page.viewportSize();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 920 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll("main h1, main a, main button")].every((node) => {
        const { left, right } = node.getBoundingClientRect();
        return left >= 0 && right <= innerWidth;
      })), screen + " fits at " + width);
    if (process.env.CHECK_FOLDER) {
      await page.screenshot({ path: process.env.CHECK_FOLDER + "/" + screen + "-" + width + ".png", fullPage: true, animations: "disabled" });
    }
  }
  await page.setViewportSize(viewport);
}

test("mailbox to Login or Signup, explicit confirmation, welcome and Overview", {
  skip: !driver, timeout: 150000,
}, async (t) => {
  const key = randomBytes(32);
  Object.assign(process.env, {
    NODE_ENV: "development", NEXT_PUBLIC_APP_URL: origin, NEXT_TELEMETRY_DISABLED: "1",
    MONGODB_URI: "mongodb://127.0.0.1:1/offline", SESSION_HMAC_KEY: key.toString("hex"),
  });
  const db = installRecoveryDatabase();
  const { default: next } = await import("next");
  const { chromium } = createRequire(import.meta.url)(driver);
  const app = next({ dev: true, hostname: "127.0.0.1", port: 3167 });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise((resolve, reject) => server.once("error", reject).listen(3167, "127.0.0.1", resolve));
  const browser = await chromium.launch({ headless: true });
  t.after(async () => { await browser.close(); server.close(); await app.close(); });
  const id = () => new mongoose.Types.ObjectId();
  const admin = id();
  const weddingId = id();
  const adminToken = randomBytes(32).toString("base64url");
  db.users.push({ _id: admin, name: "Aarav", email: "owner@example.invalid" });
  db.sessions.push({ _id: id(), userId: admin, expiresAt: new Date(Date.now() + 3600000),
    tokenHash: createHmac("sha256", key).update(adminToken).digest("hex") });
  db.weddings.push({ _id: weddingId, groomName: "Aarav", brideName: "Meera", weddingDate: "2030-02-14",
    timeZone: "Asia/Kolkata", location: { city: "Pune" } });
  db.members.push({ _id: id(), userId: admin, weddingId, role: "ADMIN", joinedAt: new Date() });
  t.mock.method(mongoose.Collection.prototype, "aggregate", function (pipeline) {
    assert.equal(this.name, "wedding_memberships");
    assert.ok(weddingId.equals(pipeline[0].$match.weddingId));
    return { toArray: async () => db.members.filter((member) => member.weddingId.equals(weddingId)).map((member) => {
      const { _id, name, email } = db.users.find((account) => account._id.equals(member.userId));
      return { ...member, user: { _id, name, email } };
    }) };
  });

  async function invite(email, role) {
    const result = await fetch(origin + "/api/members/invitations", {
      method: "POST", headers: { origin, "content-type": "application/json", cookie: "mmm_session=" + adminToken },
      body: JSON.stringify({ email, role }),
    });
    assert.equal(result.status, 201);
    const message = globalThis.recoveryMailbox?.take(email);
    const link = message?.text.split("\n").find((line) => line.startsWith(origin + review + "/"));
    assert.ok(link, "Expected a simulated invitation in the development mailbox");
    return link;
  }

  const passphrase = randomBytes(24).toString("hex");
  async function register(email) {
    const result = await fetch(origin + "/api/auth/signup", {
      method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ name: "Kavita", email, password: passphrase }),
    });
    assert.equal(result.status, 201);
  }
  const wrong = "other@example.invalid";
  await register(wrong);
  const existing = "existing@example.invalid";
  await register(existing);

  for (const isNew of [false, true]) {
    const email = isNew ? "new@example.invalid" : existing;
    const role = isNew ? "ADMIN" : "MANAGER";
    const context = await browser.newContext({ baseURL: origin, reducedMotion: isNew ? "reduce" : "no-preference",
      viewport: { width: isNew ? 390 : 1280, height: 920 } });
    const page = await context.newPage();
    page.setDefaultTimeout(18000);
    const link = await invite(email, role);
    const raw = new URL(link).hash.slice(1);
    assert.equal(raw.length, 43);
    let leaked = false;
    page.on("request", (request) => {
      if (request.url().includes(raw) || request.headers().referer?.includes(raw)) leaked = true;
      if (request.method() === "POST" && request.url().includes("/api/member-invitations/") &&
          request.url() !== origin + "/api/member-invitations/confirm/accept") leaked = true;
    });
    const open = async () => {
      const response = await page.goto(link).catch(() => { throw new Error("Failed to open invitation"); });
      await page.waitForURL(origin + review);
      return response;
    };
    const response = await open();
    assert.ok(page.url() === origin + review);
    assert.equal(response.headers()["referrer-policy"], "no-referrer");
    assert.ok(!(await page.content()).includes(raw));
    const action = page.getByRole("link", { name: isNew ? "Create an account" : "Sign in to accept" });
    await action.waitFor();
    assert.ok(!(await page.content()).includes(email));
    if (isNew) await checkLayout(page, "invite");
    const before = db.members.length;
    await action.click();

    async function authenticate(address, signup) {
      await page.waitForURL(origin + (signup ? "/signup" : "/login") + "?next=%2Fmember-invitations");
      if (signup) await page.locator("#name").fill("Kavita");
      await page.locator("#email").fill(address);
      await page.locator("#password").fill(passphrase);
      await page.locator('button[type="submit"]').click();
      await page.waitForURL(origin + review);
    }
    if (!isNew) {
      await authenticate(wrong, false);
      await page.getByText(/email doesn’t match/).waitFor();
      assert.equal(await page.getByRole("button", { name: "Accept invitation" }).count(), 0);
      await page.getByRole("button", { name: "Switch account" }).click();
    }
    await authenticate(email, isNew);
    const accept = page.getByRole("button", { name: "Accept invitation" });
    await accept.waitFor();
    await page.reload();
    await accept.waitFor();
    if (isNew) {
      await checkLayout(page, "confirm");
      await page.route("**/api/member-invitations/*/accept", (route) => route.fulfill({ status: 503 }), { times: 1 });
      await accept.click();
      await page.getByRole("button", { name: "Try again" }).waitFor();
    }
    assert.equal(db.members.length, before);
    await page.getByRole("button", { name: isNew ? "Try again" : "Accept invitation" }).click();
    await page.waitForURL(origin + review + "/joined");
    await page.getByText(/Welcome aboard/).waitFor();
    if (isNew) await checkLayout(page, "joined");
    assert.equal(db.members.length, before + 1);
    assert.equal(db.members.at(-1).role, role);
    assert.ok(db.members.at(-1).weddingId.equals(weddingId));
    assert.ok((await page.locator("main").innerText()).includes("Pune"));
    await page.getByRole("link", { name: "Go to Wedding Overview" }).click();
    await page.waitForURL(origin + "/celebration");
    await page.getByRole("link", { name: "Wedding Members" }).click();
    await page.getByText("You", { exact: true }).waitFor();
    const memberControls = page.getByRole("combobox", { name: "Role for Aarav" });
    if (role === "ADMIN") {
      assert.ok(await memberControls.isEnabled());
      await memberControls.selectOption("MANAGER");
      await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
      assert.equal(db.members[0].role, "ADMIN");
    } else {
      assert.equal(await memberControls.count(), 0);
      assert.equal(await page.getByRole("button", { name: /Member actions/ }).count(), 0);
    }
    await open();
    await page.getByText(/already been used/).waitFor();
    await page.getByRole("link", { name: "Go to Wedding Overview" }).waitFor();
    assert.equal(leaked, false);
    await context.close();
  }

  const page = await browser.newPage({ baseURL: origin });
  const expired = await invite("expired@example.invalid", "MANAGER");
  db.invitations.at(-1).expiresAt = new Date(0);
  await page.goto(expired).catch(() => { throw new Error("Could not open expired invitation"); });
  await page.getByText("This invitation has expired.").waitFor();
  await checkLayout(page, "expired");
  db.invitations.at(-1).status = "REVOKED";
  await page.reload();
  await page.getByText("This invitation is no longer available.").waitFor();
  await page.goto(review + "/bad");
  await page.getByText("This invitation link isn’t valid.").waitFor();
  assert.equal(await page.getByRole("button", { name: "Accept invitation" }).count(), 0);
});
