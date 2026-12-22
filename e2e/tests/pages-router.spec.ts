import type { Page } from '@playwright/test';
import { test, expect, env, seed, hydrated, blockHydration, cookieString, hasCookie, textOf } from './fixtures';

// cookie-prefs/theme in the Pages Router (`e2e/app/pages/`). React hydrates only `#__next` there, not the document, and
// `next/head` owns part of `<head>`. The auto `watch` fixture fails a test on any console error or hydration warning.

const cls = (page: Page) => page.evaluate(() => document.documentElement.className.split(/\s+/).filter(Boolean).sort());

/** Contents of the theme-color tags in document order; the browser uses the first one. */
const colors = (page: Page) =>
  page.evaluate(() => [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].map((m) => m.content));

test.describe('theme in the Pages Router', () => {
  test.use({ colorScheme: 'light' });

  test('the stored theme is applied before hydration, on static and server-rendered pages', async ({ page, context, watch }, info) => {
    await seed(context, env(info).baseURL, { theme: 'dark' });
    await blockHydration(page, watch);
    for (const url of ['/pages-router', '/pages-router/server']) {
      await page.goto(url);
      await expect(page.getByTestId('hydrated')).toHaveText('no');
      expect(await cls(page), url).toEqual(['dark']);
      expect((await colors(page))[0], url).toBe('#0a0a0a');
    }
  });

  test('setTheme writes the cookie, follows the OS scheme and survives a reload', async ({ page }) => {
    await page.goto('/pages-router');
    await hydrated(page);
    await expect(page.getByTestId('theme')).toHaveText('system');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.getByTestId('resolved')).toHaveText('dark');
    expect(await cls(page)).toEqual(['dark']);
    await page.getByTestId('set-light').click();
    await expect(page.getByTestId('theme')).toHaveText('light');
    expect(await cls(page)).toEqual(['light']);
    expect(hasCookie(await cookieString(page), 'theme', 'light')).toBe(true);
    await page.reload();
    await hydrated(page);
    await expect(page.getByTestId('theme')).toHaveText('light');
    expect(await cls(page)).toEqual(['light']);
  });

  test('a next-themes value in localStorage moves to the cookie', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'));
    await page.goto('/pages-router');
    await hydrated(page);
    await expect(page.getByTestId('theme')).toHaveText('dark');
    expect(hasCookie(await cookieString(page), 'theme', 'dark')).toBe(true);
    expect(await page.evaluate(() => localStorage.getItem('theme'))).toBeNull();
  });

  test('client-side navigation keeps the theme and applies the forcedTheme of a page', async ({ page }) => {
    await page.goto('/pages-router');
    await hydrated(page);
    await page.evaluate(() => ((window as unknown as { __alive: boolean }).__alive = true));
    await page.getByTestId('set-light').click();
    await page.getByTestId('to-forced').click();
    await expect(page.getByRole('heading')).toHaveText('Pages Router: forced dark');
    await expect.poll(() => cls(page)).toEqual(['dark']);
    await expect(page.getByTestId('theme')).toHaveText('light'); // the choice is kept
    await page.getByTestId('to-static').click();
    await expect.poll(() => cls(page)).toEqual(['light']);
    // getServerSideProps runs with the cookie written on this page
    await page.getByTestId('to-server').click();
    await expect(page.getByTestId('stored')).toHaveText('light');
    expect(await cls(page)).toEqual(['light']);
    expect(await page.evaluate(() => (window as unknown as { __alive?: boolean }).__alive), 'no reload').toBe(true);
  });

  test('readTheme in getServerSideProps puts the stored theme in the HTML', async ({ request }) => {
    const html = async (cookie: string) => (await request.get('/pages-router/server', { headers: { cookie } })).text();
    expect(textOf(await html('theme=dark'), 'stored')).toBe('dark');
    expect(textOf(await html('theme=neon'), 'stored')).toBe('system');
  });

  test('ThemeColor stays first when next/head changes the page tags', async ({ page }, info) => {
    // Next 14's next/head counts the tags before its `next-head-count` marker: a theme-color tag of its own makes it
    // remove the one ThemeColor put there. A documented limitation (docs/theme.md).
    test.skip(env(info).app === 'next14', 'next/head of Next 14 removes the tag');
    await page.goto('/pages-router');
    await hydrated(page);
    await page.getByTestId('set-dark').click();
    await expect.poll(() => colors(page)).toEqual(['#0a0a0a', '#111111']);
    await page.getByTestId('to-server').click();
    await expect(page).toHaveTitle('Pages Router: server');
    await expect.poll(() => colors(page)).toEqual(['#0a0a0a', '#222222']);
    await page.getByTestId('to-static').click();
    await expect(page).toHaveTitle('Pages Router');
    await expect.poll(() => colors(page)).toEqual(['#0a0a0a', '#111111']);
  });

  test('cross-tab: a Pages Router and an App Router page follow each other', async ({ context }) => {
    const a = await context.newPage();
    const b = await context.newPage();
    await a.goto('/pages-router');
    await b.goto('/theme');
    await hydrated(a);
    await hydrated(b);
    await a.getByTestId('set-dark').click();
    await expect.poll(() => cls(b)).toEqual(['dark']);
    await b.getByTestId('set-light').click();
    await expect(a.getByTestId('theme')).toHaveText('light');
    expect(await cls(a)).toEqual(['light']);
  });
});
