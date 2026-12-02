import { hydrated } from '../fixtures';
import { test, expect } from './helpers';

// /dev-checks triggers two of the package's development-only checks, on the server (loader) and in the browser:
// `definePrefs()` throws for an empty cookie name, and `set()` warns when the browser drops the cookie.
const WARNING = /cookie-prefs: big\.set\(\) wrote a cookie that does not read back/;
// Firefox reports the dropped cookie itself, in any build.
const FIREFOX = /Cookie “big” is invalid because its size is too big/;

test.describe('react router production build: no development checks', () => {
  test('nothing throws and nothing is logged', async ({ page, watch }) => {
    watch.ignore.push(FIREFOX);
    await page.goto('/dev-checks');
    await hydrated(page);
    await expect(page.getByTestId('server-empty-name')).toHaveText('accepted');
    await expect(page.getByTestId('client-empty-name')).toHaveText('accepted');
    await page.getByTestId('set-big').click();
    // the browser dropped the cookie; the auto `watch` fixture fails the test on any console warning
    await expect(page.getByTestId('big')).toHaveText('unset');
  });

  test('the client bundle does not hold the messages', async ({ page, request }) => {
    const scripts: string[] = [];
    page.on('response', (res) => {
      if (/\/assets\/.*\.js$/.test(new URL(res.url()).pathname)) scripts.push(res.url());
    });
    await page.goto('/dev-checks');
    await hydrated(page);
    expect(scripts.length).toBeGreaterThan(0);
    for (const url of scripts) {
      const text = await (await request.get(url)).text();
      expect(text, url).not.toMatch(/does not read back|needs a non-empty cookie name|cannot read document\.cookie here/);
    }
  });
});

// The second web server of the run (playwright.config.ts): `react-router dev`, Vite's dev server. Vite replaces
// `process.env.NODE_ENV` in the browser but defines no `process` there, which once kept the checks from running.
test.describe('react router dev server (vite): the development checks run', () => {
  test('definePrefs() throws on the server and in the browser; set() warns in the browser', async ({ page, baseURL, watch }) => {
    // React's development build marks hydration with console.timeStamp('Hydrated…')
    watch.ignore.push(WARNING, FIREFOX, /^Hydrated/);
    const warnings: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'warning' && WARNING.test(msg.text())) warnings.push(msg.text());
    });
    const dev = new URL(baseURL!);
    dev.port = String(Number(dev.port) + 1);
    await page.goto(new URL('/dev-checks', dev).href);
    await hydrated(page);
    await expect(page.getByTestId('server-empty-name')).toHaveText('throws');
    await expect(page.getByTestId('client-empty-name')).toHaveText('throws');

    await page.getByTestId('set-big').click();
    await expect(page.getByTestId('big')).toHaveText('unset');
    await expect.poll(() => warnings.length).toBe(1);
    expect(warnings[0]).toContain('4096 bytes (here 5003)');

    // once per pref
    await page.getByTestId('set-big').click();
    await page.getByTestId('set-big').click();
    expect(warnings).toHaveLength(1);
  });
});
