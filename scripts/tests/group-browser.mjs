// Optional Playwright Core smoke test against the compiled app. All network
// requests are intercepted, including auth. No service or real session is used.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_CORE_PATH || "playwright-core");
const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
const origin = "http://treksync.invalid";
const user = { _id: "a".repeat(24), name: "Test traveller" };
const group = {
  _id: "b".repeat(24), name: "Western Ghats", description: "Weekend hikes",
  visibility: "public", maxMembers: 6, memberCount: 2,
  members: [
    { userId: user._id, name: user.name, role: "owner" },
    { userId: "c".repeat(24), name: "Second traveller", role: "member" },
  ],
};
const invitation = { _id: "d".repeat(24), groupId: group, status: "pending" };
const request = { _id: "e".repeat(24), requestedBy: { name: "Requesting traveller" } };
const path = "/groups/" + group._id;
const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN });
const page = await browser.newPage();
page.setDefaultTimeout(6500);
const errors = [];
const writes = [];
const overflow = [];
let list = "normal";
let inviteError = false;
let requested = false;
let pending = true;
const text = value => page.getByText(value, { exact: true });
const button = name => page.getByRole("button", { name, exact: true });
const go = async (url, target) => {
  await page.goto(origin + url);
  await target.waitFor();
};

try {
  page.on("pageerror", e => errors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  await page.context().addCookies([{
    name: "treksync.auth.v1", url: origin,
    value: encodeURIComponent(JSON.stringify({ state: { token: "browser-fixture" }, version: 0 })),
  }]);
  await page.route("**/*", async route => {
    const req = route.request();
    const { pathname: url } = new URL(req.url());
    if (url.startsWith("/assets/") && /^\/assets\/[\w.-]+$/.test(url)) {
      return route.fulfill({ path: join(dist, url) });
    }
    if (req.resourceType() === "document") return route.fulfill({ path: join(dist, "index.html") });
    if (!url.startsWith("/api/")) return route.abort();
    const ok = (data, message = "Saved") => route.fulfill({ json: { success: true, data, message } });
    const fail = (status, message) => route.fulfill({ status, json: { success: false, message } });
    if (url.endsWith("/profile")) return ok(user);
    if (url.includes("/notifications")) return ok({ unreadCount: 0, notifications: [], pagination: { page: 1, totalPages: 1 } });
    if (req.headers().authorization !== "Bearer browser-fixture") return fail(401, "Unauthorized");
    if (req.method() !== "GET") {
      writes.push([req.method(), url, req.postDataJSON()]);
      await delay(120);
      if (url.endsWith("/invitations") && inviteError) return fail(409, "Invitation already exists");
      if (url.endsWith("/respond")) {
        pending = false;
        return ok({ _id: url.split("/").at(-2), groupId: group._id, ...req.postDataJSON() });
      }
      if (url.endsWith("/join-requests")) requested = true;
      if (url === "/api" + path) Object.assign(group, req.postDataJSON());
      return ok(group);
    }
    if (url.endsWith("/invite-links")) return ok([]);
    if (url.endsWith("/my-groups")) {
      if (list === "error") return fail(503, "Private detail");
      if (list === "empty") return ok([]);
      if (list === "slow") await delay(750);
      return ok([group]);
    }
    if (url.endsWith("/public")) return ok([{ ...group, hasPendingRequest: requested }]);
    if (url.endsWith("/invitations/pending")) return ok(pending ? [invitation] : []);
    if (url.endsWith("/join-requests/pending")) return ok(pending ? [request] : []);
    if (url === "/api" + path) return ok(group);
    return fail(404, "Unexpected request");
  });

  const pages = [
    ["/groups", text(group.name)], ["/groups/discover", button("Request to join")],
    ["/groups/create", button("Create group")], [path, button("Send Invitation")],
    [path + "/settings", button("Save Changes")], [path + "/members", button("Transfer Ownership")],
    ["/groups/invitations", button("Accept")], [path + "/join-requests", button("Approve")],
  ];
  for (const width of [320, 375, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    for (const [url, target] of pages) {
      await go(url, target);
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await page.locator(".groups-app").evaluate(el => el.getBoundingClientRect().top < innerHeight / 2), "Group content below the fold");
      const bad = await page.evaluate(() => {
        const areas = document.querySelectorAll("html, body, .page-content, .groups-app, .group-card, .create-form, .member-row, .form-actions, .detail-content, .groups-app button");
        return [...areas].filter(el => el.scrollWidth > el.clientWidth + 2).map(el => [el.className || el.tagName, el.scrollWidth, el.clientWidth]);
      });
      if (bad.length) overflow.push([width, url, bad]);
      if (process.env.GROUP_SCREENSHOTS && (width === 320 || width === 1440)) {
        await page.screenshot({ fullPage: true, path: resolve(process.env.GROUP_SCREENSHOTS, width + "-" + url.replaceAll("/", "_") + ".png") });
      }
    }
    console.log("Rendered eight group routes at", width);
  }
  console.log("Overflow checks", JSON.stringify(overflow));
  list = "slow";
  await go("/groups", page.getByText(/Loading your groups/));
  await text(group.name).waitFor();
  list = "empty";
  await go("/groups", text("Your next adventure needs a crew."));
  list = "error";
  await go("/groups", button("Try again"));
  assert.doesNotMatch(await page.locator(".groups-app").innerText(), /Private detail/);
  list = "normal";
  await button("Try again").click();
  await text(group.name).waitFor();
  await go("/groups/create", button("Create group"));
  await page.locator("#group-name").fill(group.name);
  await button("Create group").click();
  await page.waitForURL(origin + path);
  const email = page.getByLabel("Email address");
  await email.fill("invalid@domain");
  await button("Send Invitation").click();
  await text("Enter a valid email address.").waitFor();
  inviteError = true;
  await email.fill("test@example.invalid");
  await button("Send Invitation").click();
  await text("Invitation already exists").waitFor();
  inviteError = false;
  await email.fill("GUEST@example.invalid");
  await page.keyboard.press("Tab");
  assert.ok(await button("Send Invitation").evaluate(el => el.matches(":focus-visible") && getComputedStyle(el).outlineStyle !== "none"));
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await text("Saved").waitFor();
  assert.equal(writes.filter(([, url]) => url.endsWith("/invitations")).length, 2);
  assert.deepEqual(writes.at(-1)[2], { email: "guest@example.invalid" });
  await go(path + "/settings", button("Save Changes"));
  await page.locator("#settings-name").fill("Updated group");
  await button("Save Changes").click();
  await text("Saved").waitFor();
  assert.equal(group.name, "Updated group");
  await go("/groups/discover", button("Request to join"));
  await button("Request to join").click();
  await button("Request sent").waitFor();
  assert.ok(await button("Request sent").isDisabled());
  for (const [url, label, status, row] of [
    ["/groups/invitations", "Decline", "rejected", invitation],
    ["/groups/invitations", "Accept", "accepted", invitation],
    [path + "/join-requests", "Approve", "approved", request],
    [path + "/join-requests", "Reject", "rejected", request],
  ]) {
    pending = true;
    await go(url, button(label));
    await button(label).click();
    await page.getByText(/No pending/).waitFor();
    assert.ok(writes.at(-1)[1].endsWith("/" + row._id + "/respond"));
    assert.deepEqual(writes.at(-1)[2], { status });
    if (status === "accepted") {
      await page.getByRole("link", { name: "Open group" }).click();
      await page.waitForURL(origin + path);
    }
  }
  group.members[0].role = "member";
  await go(path, text("View Members"));
  assert.equal(await button("Send Invitation").count(), 0);
  await go(path + "/join-requests", page.getByText(/Only owners/));
  assert.equal(await button("Approve").count(), 0);
  assert.deepEqual(errors, []);
  assert.deepEqual(overflow, []);
  console.log("PASS browser interactions, keyboard focus, roles and responsive layout with API fixtures");
} catch (error) {
  console.error(errors, (await page.locator("body").innerText()).slice(0, 500));
  throw error;
} finally {
  await browser.close();
}
