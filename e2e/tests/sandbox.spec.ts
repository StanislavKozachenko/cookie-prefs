import type { Page } from '@playwright/test';
import { test, expect, blockHydration } from './fixtures';

/** Open `path` of the app in an iframe with an opaque origin, where `document.cookie` and storage throw. */
async function openSandboxed(page: Page, path: string) {
  await page.route('**/sandbox-host', (route) =>
    route.fulfill({ contentType: 'text/html', body: `<!doctype html><iframe sandbox="allow-scripts" src="${path}"></iframe>` }),
  );
  await page.goto('/sandbox-host');
  const frame = page.frames().find((f) => f.url().endsWith(path))!;
  const denied = await frame.evaluate(() => {
    try {
      void document.cookie;
      return false;
    } catch {
      return true;
    }
  });
  expect(denied, 'document.cookie throws in the iframe').toBe(true);
  return frame;
}

// The `watch` fixture fails each of these on any uncaught error.
test.describe('sandboxed iframe without allow-same-origin', () => {
  test.use({ colorScheme: 'dark' });

  test('the inline scripts apply the defaults without hydration', async ({ page, watch }) => {
    await blockHydration(page, watch);
    const prefs = await openSandboxed(page, '/script');
    await expect(prefs.locator('html')).toHaveAttribute('data-density', 'cozy');
    await expect(prefs.locator('html')).toHaveAttribute('data-sidebar', 'true');
    await expect(prefs.locator('html')).toHaveClass('system');

    await page.unrouteAll();
    await blockHydration(page, watch);
    const theme = await openSandboxed(page, '/theme-color/sandboxed');
    await expect(theme.locator('html')).toHaveClass('dark');
    await expect(theme.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0a0a0a');
  });

  test('prefs keep their defaults after hydration, and set() does nothing', async ({ page }) => {
    const frame = await openSandboxed(page, '/script');
    await expect(frame.getByTestId('hydrated')).toHaveText('yes');
    await frame.getByTestId('set-density-compact').click();
    await frame.getByTestId('toggle-sidebar').click();
    await frame.getByTestId('reset-sidebar').click();
    await expect(frame.getByTestId('density')).toHaveText('cozy');
    await expect(frame.locator('html')).toHaveAttribute('data-density', 'cozy');
    await expect(frame.locator('html')).toHaveAttribute('data-sidebar', 'true');
  });

  test('the theme and its colour stay after hydration, and setTheme() does nothing', async ({ page }) => {
    const frame = await openSandboxed(page, '/theme-color/sandboxed');
    await expect(frame.getByTestId('hydrated')).toHaveText('yes');
    await frame.getByTestId('set-light').click();
    await expect(frame.getByTestId('theme')).toHaveText('system');
    await expect(frame.locator('html')).toHaveClass('dark');
    await expect(frame.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#0a0a0a');
  });
});
