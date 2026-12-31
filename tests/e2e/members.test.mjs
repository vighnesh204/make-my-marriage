// Optional browser check after a production build with NEXT_PUBLIC_APP_URL=http://localhost:3158.
// Supply an existing playwright-core installation via PLAYWRIGHT_CORE_PATH. No database is used.
import assert from "node:assert/strict";
import { randomBytes, createHmac } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { test } from "node:test";
import mongoose from "mongoose";
import next from "next";

const origin = "http://localhost:3158";
const route = "/app/settings/members";
const driver = process.env.PLAYWRIGHT_CORE_PATH;

test("protected workspace on desktop and mobile", { skip: !driver, timeout: 90000 }, async (t) => {
  const { chromium } = createRequire(import.meta.url)(driver);
  const key = randomBytes(32);
  const token = randomBytes(32).toString("base64url");
  Object.assign(process.env, {
    NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_APP_URL: origin,
    MONGODB_URI: "mongodb://127.0.0.1:1/offline_tests", SESSION_HMAC_KEY: key.toString("hex"),
  });
  const id = () => new mongoose.Types.ObjectId();
  const wedding = { _id: id(), brideName: "Meera Sharma", groomName: "Aarav Kapoor",
    weddingDate: "2030-02-14", timeZone: "Asia/Kolkata", location: { city: "Pune" } };
  const rows = ["Meera Sharma", "Aarav Kapoor", "Priya Verma", "Rohan Mehta"].map((name, i) => ({
    _id: id(), weddingId: wedding._id, role: i < 2 ? "ADMIN" : "MANAGER", joinedAt: new Date(),
    user: { _id: id(), name, email: name.toLowerCase().replace(" ", ".") + "@example.invalid" },
  }));
  const current = rows[0];
  const accounts = rows.map((row) => row.user);
  const pending = [];
  let invitationReads = 0;
  const session = { _id: id(), userId: current.user._id, expiresAt: new Date(Date.now() + 3600000) };
  const hash = createHmac("sha256", key).update(token).digest("hex");
  let loggedOut = false;
  let failList = false;
  let empty = false;
  t.mock.method(mongoose, "connect", async () => mongoose);
  t.mock.method(mongoose.connection, "transaction", async (work) => work({ fixture: true }));
  function matchesMember(row, filter) {
    return (!filter._id || filter._id.equals(row._id)) && (!filter.userId || filter.userId.equals(row.user._id)) &&
      (!filter.weddingId || filter.weddingId.equals(wedding._id)) && (!filter.role || filter.role === row.role);
  }
  t.mock.method(mongoose.Collection.prototype, "find", function (filter) {
    assert.equal(this.name, "wedding_member_invitations");
    assert.ok(filter.weddingId.equals(wedding._id));
    invitationReads++;
    return { toArray: async () => pending.slice() };
  });
  t.mock.method(mongoose.Collection.prototype, "countDocuments", async function (filter) {
    return this.name === "wedding_memberships" ? rows.filter((row) => matchesMember(row, filter)).length : pending.length;
  });
  t.mock.method(mongoose.Collection.prototype, "updateOne", async function (filter, update) {
    if (this.name === "weddings") {
      assert.ok(filter._id.equals(wedding._id) && update.$inc.__v === 1);
      return { matchedCount: 1, modifiedCount: 1 };
    }
    if (this.name === "wedding_memberships") {
      const target = rows.find((row) => matchesMember(row, filter));
      if (target) target.role = update.$set.role;
      return { matchedCount: target ? 1 : 0 };
    }
    assert.equal(this.name, "wedding_member_invitations");
    assert.ok(filter.weddingId.equals(wedding._id));
    assert.equal(update.$set.status, "REVOKED");
    const index = pending.findIndex((item) => filter._id.equals(item._id));
    if (index < 0) return { matchedCount: 0 };
    pending.splice(index, 1);
    return { matchedCount: 1 };
  });
  t.mock.method(mongoose.Collection.prototype, "findOne", async function (filter) {
    if (this.name === "sessions") return !loggedOut && filter.tokenHash === hash ? session : null;
    if (this.name === "users") return accounts.find((user) => filter._id.equals(user._id)) ?? null;
    if (this.name === "wedding_memberships") {
      const member = rows.find((row) => matchesMember(row, filter));
      return member ? { ...member, userId: member.user._id } : null;
    }
    if (this.name === "weddings") return wedding;
    throw new Error("Unexpected read");
  });
  t.mock.method(mongoose.Collection.prototype, "aggregate", () => ({
    toArray: async () => {
      if (failList) throw new Error("Simulated offline failure");
      return empty ? [] : rows;
    },
  }));
  t.mock.method(mongoose.Collection.prototype, "deleteOne", async function (filter) {
    if (this.name === "wedding_memberships") {
      const index = rows.findIndex((row) => matchesMember(row, filter));
      if (index >= 0) rows.splice(index, 1);
      return { deletedCount: index >= 0 ? 1 : 0 };
    }
    assert.equal(this.name, "sessions");
    loggedOut = true;
    return { deletedCount: 1 };
  });

  const app = next({ dev: false, hostname: "localhost", port: 3158 });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise((resolve, reject) => server.once("error", reject).listen(3158, "127.0.0.1", resolve));
  t.after(async () => { server.close(); await app.close(); });
  const browser = await chromium.launch({ headless: true });
  t.after(() => browser.close());
  const context = await browser.newContext({ baseURL: origin });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(route);
  await page.waitForURL("**/login?next=**");
  await context.addCookies([{ name: "mmm_session", value: token, url: origin, httpOnly: true }]);
  await page.goto("/celebration");
  await page.getByRole("link", { name: "Wedding Members" }).click();
  await page.waitForURL(origin + route);
  await page.getByText("You", { exact: true }).waitFor();
  assert.equal(await page.getByRole("listitem").count(), 4);
  const response = await page.request.get("/api/members");
  assert.equal(response.status(), 200);
  assert.equal((await response.json()).data.length, 4);
  assert.equal(await page.locator("aside [aria-current=page]").innerText(), "Wedding Members");
  const email = page.getByLabel("Email address", { exact: true });
  const role = page.getByRole("combobox", { name: "Role", exact: true });
  const submit = page.getByRole("button", { name: "Send invitation" });
  await page.getByText("No pending invitations").waitFor();
  assert.equal(await role.inputValue(), "MANAGER");
  await email.fill("invalid");
  await submit.click();
  await page.getByText(/Enter a valid email/).waitFor();
  assert.ok(await email.evaluate((el) => el === document.activeElement));
  // The development mailbox is disabled in production. Check the real failure before simulating delivery.
  await email.fill("friend@example.invalid");
  await submit.click();
  await page.getByText(/send the invitation. Please try again/).waitFor();
  assert.equal(await email.inputValue(), "friend@example.invalid");
  await page.route("**/api/members/invitations", async (intercept) => {
    if (intercept.request().method() !== "POST") return intercept.continue();
    const body = intercept.request().postDataJSON();
    if (pending.some((item) => item.email === body.email)) {
      return intercept.fulfill({ status: 409, json: { error: { message: "An invitation is already pending for this email." } } });
    }
    const record = { ...body, _id: id(), createdAt: new Date(), expiresAt: new Date(Date.now() + 604800000) };
    pending.unshift(record);
    await intercept.fulfill({ status: 201, json: { data: { ...body, id: record._id.toString(), status: "PENDING", expiresAt: record.expiresAt } } });
  });
  await role.selectOption("ADMIN");
  await submit.click();
  await page.getByText("Invitation sent to", { exact: false }).waitFor();
  const revoke = page.getByRole("button", { name: "Revoke invitation for friend@example.invalid" });
  await revoke.waitFor();
  assert.equal(await role.inputValue(), "MANAGER");
  assert.equal(pending[0].role, "ADMIN");
  await email.fill("friend@example.invalid");
  await submit.click();
  await page.getByText(/already pending for this email/).waitFor();
  assert.equal(pending.length, 1);
  await revoke.click();
  const modal = page.getByRole("dialog", { name: "Revoke invitation?" });
  await modal.waitFor();
  await page.keyboard.press("Escape");
  await modal.waitFor({ state: "hidden" });
  assert.equal(pending.length, 1);
  assert.ok(await revoke.evaluate((el) => el === document.activeElement));
  await page.setViewportSize({ width: 390, height: 844 });
  await email.fill("planner@example.invalid");
  await submit.click();
  await page.getByRole("button", { name: "Revoke invitation for planner@example.invalid" }).waitFor();
  assert.equal(pending[0].role, "MANAGER");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.setViewportSize({ width: 320, height: 844 });
  await revoke.click();
  await modal.getByRole("button", { name: "Revoke invitation" }).click();
  await page.getByText(/Invitation revoked for/).waitFor();
  await revoke.waitFor({ state: "detached" });
  assert.equal(pending.length, 1);
  await page.setViewportSize({ width: 1280, height: 844 });
  const actions = (name) => page.getByRole("button", { name: "Member actions for " + name });
  const select = (name) => page.getByRole("combobox", { name: "Role for " + name });
  const snap = async (name) => {
    if (process.env.CHECK_FOLDER) {
      const fullPage = name === "admin" || name === "mobile";
      if (fullPage) await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: process.env.CHECK_FOLDER + "/" + name + ".png", fullPage, animations: "disabled" });
    }
  };
  assert.ok(await actions("Meera Sharma").isDisabled());
  assert.ok(await select("Meera Sharma").isDisabled());
  await snap("admin");
  await select("Priya Verma").selectOption("ADMIN");
  const change = page.getByRole("dialog", { name: "Change member role?" });
  await change.waitFor();
  assert.equal(rows[2].role, "MANAGER");
  await page.keyboard.press("Escape");
  await change.waitFor({ state: "hidden" });
  await actions("Priya Verma").click();
  await page.getByRole("button", { name: "Make Admin" }).click();
  await snap("promote");
  await page.route("**/api/members/" + rows[2]._id, (r) => r.fulfill({ status: 503 }), { times: 1 });
  await change.getByRole("button", { name: "Update role" }).click();
  await change.getByRole("alert").waitFor();
  assert.equal(rows[2].role, "MANAGER");
  await change.getByRole("button", { name: "Update role" }).click();
  await page.getByText("Priya Verma is now an Admin.").waitFor();
  assert.equal(rows[2].role, "ADMIN");
  await page.setViewportSize({ width: 390, height: 844 });
  await select("Priya Verma").selectOption("MANAGER");
  await change.getByRole("button", { name: "Update role" }).click();
  await page.getByText("Priya Verma is now a Manager.").waitFor();
  assert.equal(rows[2].role, "MANAGER");
  await snap("mobile");
  await actions("Aarav Kapoor").click();
  await page.getByRole("button", { name: "Remove member", exact: true }).click();
  const remove = page.getByRole("dialog", { name: "Remove member?" });
  await remove.getByText(/Admin.*lose access/).waitFor();
  await snap("remove");
  await remove.getByRole("button", { name: "Cancel" }).click();
  assert.equal(rows.length, 4);
  await actions("Aarav Kapoor").click();
  await page.getByRole("button", { name: "Remove member", exact: true }).click();
  await remove.getByRole("button", { name: "Remove member" }).click();
  await page.getByText(/only Admin/).waitFor();
  assert.equal(rows.length, 3);
  assert.equal(await actions("Aarav Kapoor").count(), 0);
  // Another Admin promoted this member while the removal confirmation was open.
  await actions("Priya Verma").click();
  await page.getByRole("button", { name: "Remove member", exact: true }).click();
  rows[1].role = "ADMIN";
  await remove.getByRole("button", { name: "Remove member" }).click();
  await page.getByText(/This membership changed/).waitFor();
  assert.equal(await select("Priya Verma").inputValue(), "ADMIN");
  assert.equal(rows.length, 3);
  await page.setViewportSize({ width: 1280, height: 844 });
  current.role = "MANAGER";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.getByText(/Manager view/).waitFor();
  assert.equal(await email.count(), 0);
  // The new document's HTML appears before React reattaches the session listeners.
  await page.waitForLoadState("networkidle");
  current.role = "ADMIN";
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await email.waitFor();
  await page.waitForLoadState("networkidle");
  rows.shift();
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForURL(origin + "/create-wedding");
  assert.equal((await page.request.get("/api/members")).status(), 403);
  assert.equal((await page.request.get("/api/auth/me")).status(), 200);
  rows.unshift(current);
  await page.goto(route);
  await page.getByRole("link", { name: "Wedding Overview" }).click();
  await page.waitForURL(origin + "/celebration");

  empty = true;
  await page.goto(route);
  await page.getByText("No active members to show.").waitFor();
  empty = false;
  current.role = "MANAGER";
  const adminReads = invitationReads;
  failList = true;
  await page.goto(route);
  const retry = page.getByRole("button", { name: "Try again" });
  await retry.waitFor();
  failList = false;
  await retry.click();
  await page.getByText(/Manager view/).waitFor();
  assert.equal(await page.getByRole("button", { name: /Member actions/ }).count(), 0);
  assert.equal(await page.getByRole("combobox").count(), 0);
  assert.equal(invitationReads, adminReads);
  assert.equal(await email.count(), 0);
  assert.equal(await page.getByText("Pending invitations", { exact: true }).count(), 0);
  assert.ok(!(await page.content()).includes("planner@example.invalid"));
  await page.emulateMedia({ reducedMotion: "reduce" });
  rows[1].user.name = "Long name ".repeat(10);
  rows[1].user.email = "long".repeat(16) + "@example.invalid";
  await page.reload();
  await page.getByText(rows[1].user.email).waitFor();
  assert.equal(await page.locator(".workspace-reveal").evaluate((el) => getComputedStyle(el).animationName), "none");
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.equal(await page.getByRole("button", { name: "Open navigation" }).isVisible(), width < 1024);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  const open = page.getByRole("button", { name: "Open navigation" });
  await open.click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await open.click();
  await page.getByRole("link", { name: "Wedding Overview" }).click();
  await page.waitForURL(origin + "/celebration");
  await page.getByRole("link", { name: "Wedding Members" }).click();
  const otherTab = await context.newPage();
  otherTab.setDefaultTimeout(8000);
  await otherTab.setViewportSize({ width: 390, height: 844 });
  await otherTab.goto(origin + route);
  await otherTab.getByText("You", { exact: true }).waitFor();
  await otherTab.getByRole("button", { name: "Open navigation" }).click();
  await open.click();
  await page.getByRole("button", { name: "Log out" }).click();
  await page.waitForURL(origin + "/");
  assert.ok(loggedOut);
  await otherTab.waitForURL("**/login?next=**");
  assert.equal(await otherTab.getByText(current.user.email).count(), 0);
  await page.goto(route);
  await page.waitForURL("**/login?next=**");
});
