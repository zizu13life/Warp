const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const jsQR = require('jsqr');
const { PNG } = require('pngjs');

const primary = 'https://workspace.ffast.one';
const alias = 'https://workspace.ffastworks.com';
const linkHosts = ['https://go.ffast.one', 'https://link.ffastworks.com'];
const issuer = process.env.OIDC_ISSUER;
const memberGroup = `${new URL(issuer).origin}/admin/realms/${issuer.split('/').at(-1)}/users/${process.env.E2E_MEMBER_ID}/groups/${process.env.E2E_TEAM_ID}`;

async function waitFor(action, message, deadlineMs = 60_000) {
  const deadline = Date.now() + deadlineMs;
  do {
    try { if (await action()) return; } catch { /* Retry while dependencies start. */ }
    await new Promise(resolve => setTimeout(resolve, 1000));
  } while (Date.now() < deadline);
  assert.fail(message);
}

async function signIn(page, user, password) {
  await page.goto(primary);
  await page.locator('#username').fill(user);
  await page.locator('#password').fill(password);
  await page.locator('#kc-login').click();
  await page.waitForURL(`${primary}/**`);
}

async function main() {
  await waitFor(async () => (await fetch(`${linkHosts[0]}/readyz`)).ok, 'FFASTLINK did not become ready');
  const redirect = await fetch(`${alias}/analytics?period=7d`, { redirect: 'manual' });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get('location'), `${primary}/analytics?period=7d`);
  assert.equal((await fetch(`${alias}/auth/logout`, { method: 'POST' })).status, 405);
  assert.equal((await fetch(`${primary}/api/v1/me`)).status, 401);

  const browser = await chromium.launch({ args: ['--no-sandbox'] });
  let token;
  try {
    const denied = await browser.newPage();
    await signIn(denied, 'nonmember', process.env.E2E_NONMEMBER_PASSWORD);
    assert.match(await denied.locator('body').innerText(), /team membership is required/i);
    await denied.context().close();

    const page = await browser.newPage();
    await signIn(page, 'member', process.env.E2E_MEMBER_PASSWORD);
    assert.equal(await page.title(), 'FFASTLINK');
    assert.equal((await page.request.get(`${primary}/api/v1/me`)).status(), 200);
    assert.ok((await page.context().cookies()).some(cookie => cookie.name === '__Host-ffastlink-session' && cookie.secure && cookie.httpOnly));
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => document.activeElement.matches(':focus-visible')));
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));

    const slug = `e2e-${Date.now()}`;
    const link = await page.request.post(`${primary}/api/v1/links`, { headers: { Origin: primary }, data: { original_url: 'https://example.com/before', custom_slug: slug } });
    assert.equal(link.status(), 201);
    const { id } = await link.json();
    for (const origin of linkHosts) {
      assert.equal((await fetch(`${origin}/api/v1/me`)).status, 404);
      const response = await fetch(`${origin}/${slug}`, { redirect: 'manual' });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get('location'), 'https://example.com/before');
      const code = await page.request.get(`${primary}/api/v1/links/${id}/qr?host=${new URL(origin).host}`);
      assert.equal(code.status(), 200);
      const png = PNG.sync.read(await code.body());
      assert.equal(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data, `${origin}/${slug}`);
    }
    assert.equal((await page.request.patch(`${primary}/api/v1/links/${id}`, { headers: { Origin: primary }, data: { original_url: 'https://example.com/after' } })).status(), 200);
    for (const origin of linkHosts) assert.equal((await fetch(`${origin}/${slug}`, { redirect: 'manual' })).headers.get('location'), 'https://example.com/after');

    assert.equal((await page.request.post(`${primary}/auth/logout`, { headers: { Origin: primary } })).status(), 204);
    assert.equal((await page.request.get(`${primary}/api/v1/me`)).status(), 401);
    await page.goto(`${primary}/auth/login`);
    await page.waitForURL(`${primary}/`);
    assert.equal((await page.request.get(`${primary}/api/v1/me`)).status(), 200);

    const fixture = await fetch(`${issuer}/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'ffastlink-e2e-fixtures', client_secret: process.env.E2E_FIXTURE_SECRET }) });
    assert.equal(fixture.status, 200);
    assert.equal((await fetch(memberGroup, { method: 'DELETE', headers: { Authorization: `Bearer ${(await fixture.json()).access_token}` } })).status, 204);
    token = true;
    await waitFor(async () => (await page.request.get(`${primary}/api/v1/me`)).status() === 401, 'Group removal never expired the session', 65_000);
    console.log('Passed Keycloak member and nonmember, redirect, session refresh, SSO logout, responsive layout, and both QR domains');
  } finally {
    if (token) {
      const fixture = await fetch(`${issuer}/protocol/openid-connect/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'ffastlink-e2e-fixtures', client_secret: process.env.E2E_FIXTURE_SECRET }) });
      const restored = await fetch(memberGroup, { method: 'PUT', headers: { Authorization: `Bearer ${(await fixture.json()).access_token}` } });
      assert.equal(restored.status, 204);
    }
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
