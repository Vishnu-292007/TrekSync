// Optional browser portion of the isolated replica-set test. Use separate cookie jars.
// Only Group requests reach a server, always the ephemeral loopback HTTP listener.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE_PATH || "playwright-core");
const dist = fileURLToPath(new URL("../../frontend/dist/", import.meta.url));
const origin = "http://treksync.invalid";

export async function verifySessions({ base, sign }, path, owner, guest) {
    const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN });
    async function session(user) {
        const page = await browser.newPage({ viewport: { width: 375, height: 820 } });
        page.setDefaultTimeout(10000);
        await page.context().addCookies([{
            name: "treksync.auth.v1", url: origin,
            value: encodeURIComponent(JSON.stringify({ state: { token: sign(user._id) }, version: 0 }))
        }]);
        await page.route("**/*", async route => {
            const req = route.request();
            const url = new URL(req.url()).pathname;
            if (/^\/assets\/[\w.-]+$/.test(url)) return route.fulfill({ path: join(dist, url) });
            if (req.resourceType() === "document") return route.fulfill({ path: join(dist, "index.html") });
            if (url.endsWith("/users/profile")) return route.fulfill({ json: { data: user } });
            if (url.includes("/notifications")) return route.fulfill({ json: { data: { unreadCount: 0 } } });
            if (!url.startsWith("/api/groups/")) return route.abort();
            const response = await fetch(base + url.slice("/api/groups".length), {
                method: req.method(), redirect: "error",
                headers: { Authorization: req.headers().authorization, "Content-Type": "application/json" },
                body: req.postData()
            });
            return route.fulfill({ status: response.status, json: await response.json() });
        });
        return page;
    }
    try {
        const a = await session(owner);
        const b = await session(guest);
        await a.goto(origin + "/groups" + path);
        await a.getByLabel("Email address").fill(guest.email);
        await a.getByRole("button", { name: "Send Invitation" }).click();
        await a.getByText("Invitation created successfully").waitFor();
        await b.goto(origin + "/groups/invitations");
        await b.getByRole("button", { name: "Accept" }).click();
        await b.getByRole("link", { name: "Open group" }).click();
        await b.locator(".detail-hero").waitFor();
        await b.reload();
        await b.getByText("View Members").waitFor();
        assert.equal(await b.getByLabel("Email address").count(), 0);
        await a.reload();
        await a.locator(".member-list").getByText(guest.name, { exact: true }).waitFor();
    } finally { await browser.close(); }
}
