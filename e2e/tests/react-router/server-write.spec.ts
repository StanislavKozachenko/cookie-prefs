import { hydrated, htmlState, textOf } from '../fixtures';
import { test, expect } from './helpers';

// The action of /server-write sets `locale` (from the form) and `density` with raw `Set-Cookie` headers built from
// `toCookie()`: React Router has no cookie API to pass the cookie object to.
const LOCALE = 'pt BR; "x"=\u00e9';
const ATTRIBUTES = '; Path=/; Max-Age=34560000; SameSite=lax';

test.describe('react router action: a pref written with a Set-Cookie header', () => {
  test('raw response: one header per pref, the value URI-encoded; the next request renders it', async ({ request }) => {
    const res = await request.post('/server-write', { form: { locale: LOCALE } });
    expect(res.status()).toBe(200);
    const written = res.headersArray().filter((h) => h.name.toLowerCase() === 'set-cookie').map((h) => h.value);
    expect(written).toEqual([`locale=${encodeURIComponent(LOCALE)}${ATTRIBUTES}`, `density=compact${ATTRIBUTES}`]);

    // the request context keeps the cookies, like a browser
    const html = await (await request.get('/server-write')).text();
    expect(textOf(html, 'loader-locale'), 'loader (readPrefs)').toBe(LOCALE);
    expect(textOf(html, 'locale'), 'usePref in first HTML').toBe(LOCALE);
    expect(textOf(html, 'loader-density')).toBe('compact');
    expect(textOf(html, 'density')).toBe('compact');
  });

  test('browser: the revalidated loader reads the written cookies; hooks and <html> follow', async ({ page, context, baseURL }) => {
    await page.goto('/server-write');
    await hydrated(page);
    const t = (id: string) => page.getByTestId(id);
    await expect(t('loader-locale')).toHaveText('');
    await expect(t('loader-density')).toHaveText('cozy');
    await page.evaluate(() => ((window as unknown as { __alive: boolean }).__alive = true));

    await t('action-write').click();
    // React Router calls the loaders again after an action; that request carries the new cookies
    await expect(t('loader-locale')).toHaveText(LOCALE);
    await expect(t('loader-density')).toHaveText('compact');
    expect(await page.evaluate(() => (window as unknown as { __alive?: boolean }).__alive), 'no full reload').toBe(true);
    const cookies = await context.cookies(baseURL!);
    expect(cookies.find((c) => c.name === 'locale')?.value).toBe(encodeURIComponent(LOCALE));
    expect(cookies.find((c) => c.name === 'density')?.value).toBe('compact');
    // the client reads the cookie the server wrote like one of its own
    expect(await page.evaluate(() => document.cookie)).toContain(`locale=${encodeURIComponent(LOCALE)}`);

    await page.reload();
    await hydrated(page);
    await expect(t('locale')).toHaveText(LOCALE);
    await expect(t('density')).toHaveText('compact');
    expect((await htmlState(page)).density).toBe('compact');
  });
});
