// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import * as z from 'zod';
import { definePrefs, pref, readPrefs, snapshotPrefs } from '../../index';
import { prefsScript } from '../../script/index';

const prefs = definePrefs({
  theme: pref.enum(['light', 'dark']).default('light').reflect('class'),
  locale: pref.string(),
});

let warn: MockInstance<typeof console.warn>;

beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('without a DOM', () => {
  it('runs in an environment with no document', () => {
    expect(typeof document).toBe('undefined');
  });

  it('get() returns the default', () => {
    expect(prefs.theme.get()).toBe('light');
    expect(prefs.locale.get()).toBeUndefined();
  });

  it('get() warns once per pref in development, pointing to read()', () => {
    const { a, b } = definePrefs({ a: pref.string(), b: pref.string() });
    a.get();
    a.get();
    b.get();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]![0]).toMatch(/a\.get\(\).*read\(\)/);
  });

  it('get() does not warn in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    definePrefs({ a: pref.string() }).a.get();
    expect(warn).not.toHaveBeenCalled();
  });

  it('set() and reset() are no-ops and do not run updaters', () => {
    const updater = vi.fn(() => 'dark' as const);
    expect(() => prefs.theme.set('dark')).not.toThrow();
    expect(() => prefs.theme.set(updater)).not.toThrow();
    expect(() => prefs.theme.reset()).not.toThrow();
    expect(updater).not.toHaveBeenCalled();
    expect(prefs.theme.get()).toBe('light');
  });

  it('subscribe() opens no channel and returns an unsubscribe', () => {
    const Channel = vi.fn();
    vi.stubGlobal('BroadcastChannel', Channel);
    const off = prefs.theme.subscribe(() => {});
    expect(Channel).not.toHaveBeenCalled();
    expect(off).not.toThrow();
  });

  it('reads request cookies', () => {
    expect(prefs.theme.read('theme=dark')).toBe('dark');
    expect(readPrefs(prefs, 'theme=dark; locale=de')).toEqual({ theme: 'dark', locale: 'de' });
    expect(snapshotPrefs(prefs, 'theme=dark; other=1')).toEqual({ theme: 'dark' });
  });

  it('hands every request its own json and custom values', () => {
    const shared = definePrefs({
      columns: pref.json(z.array(z.string())).default([]),
      since: pref.custom({ parse: (raw) => new Date(raw), serialize: (d: Date) => d.toISOString() }),
    });
    const header = 'columns=%5B%22a%22%5D; since=2026-01-01T00%3A00%3A00.000Z';
    // request A mutates what it read, from the header and from a snapshot
    const a = readPrefs(shared, header);
    a.columns.push('leaked');
    a.since!.setFullYear(1999);
    (shared.columns.read(snapshotPrefs(shared, header)) as string[]).push('leaked');
    // request B, with the same cookies
    const b = readPrefs(shared, header);
    expect(b).toEqual({ columns: ['a'], since: new Date('2026-01-01T00:00:00.000Z') });
    expect(b.columns).not.toBe(a.columns);
    expect(shared.columns.read({ columns: '["a"]' })).toEqual(['a']);
  });

  it('toCookie() warns once per pref in development for a cookie that needs Secure and has none', () => {
    const shared = definePrefs({
      a: pref.string().options({ sameSite: 'none' }),
      b: pref.string().options({ name: '__Host-b' }),
      c: pref.string().options({ name: '__secure-c' }),
      d: pref.string().options({ partitioned: true }),
    });
    expect(shared.a.toCookie('1')).toStrictEqual({ name: 'a', value: '1', path: '/', maxAge: 34560000, sameSite: 'none' });
    shared.a.toCookie('2');
    shared.b.toCookie('1');
    shared.c.toCookie('1');
    shared.d.toCookie('1');
    expect(warn).toHaveBeenCalledTimes(4);
    expect(warn.mock.calls[0]![0]).toMatch(/a\.toCookie\(\).*browsers drop.*SameSite=None, Partitioned.*secure: true/);
    expect(warn.mock.calls[1]![0]).toMatch(/b\.toCookie\(\)/);
    expect(warn.mock.calls[2]![0]).toMatch(/c\.toCookie\(\)/);
    expect(warn.mock.calls[3]![0]).toMatch(/d\.toCookie\(\)/);
  });

  it('toCookie() warns once per pref in development for a __Host- name with a domain or a path', () => {
    const shared = definePrefs(
      {
        a: pref.string().options({ name: '__Host-a', domain: 'example.com' }),
        b: pref.string().options({ name: '__host-b', path: '/app' }),
        // fine: no domain and the root path, or a name without that prefix
        c: pref.string().options({ name: '__Host-c', domain: '' }),
        d: pref.string().options({ name: '__Secure-d', domain: 'example.com', path: '/app' }),
        e: pref.string().options({ name: 'x__Host-e', path: '/app' }),
      },
      { secure: true },
    );
    for (const p of Object.values(shared)) p.toCookie('1');
    expect(shared.a.toCookie('2')).toMatchObject({ name: '__Host-a', value: '2', domain: 'example.com', path: '/' });
    expect(warn).toHaveBeenCalledTimes(2);
    expect(warn.mock.calls[0]![0]).toMatch(/a\.toCookie\(\).*browsers drop.*__Host- prefix needs path '\/' and no domain/);
    expect(warn.mock.calls[1]![0]).toMatch(/b\.toCookie\(\)/);

    vi.stubEnv('NODE_ENV', 'production');
    definePrefs({ a: pref.string().options({ name: '__Host-a', path: '/app', secure: true }) }).a.toCookie('1');
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('toCookie() warns once per pref in development for a value over 4096 bytes, and leaves it as is', () => {
    const { locale } = definePrefs({ locale: pref.string() });
    const value = 'x'.repeat(5000);
    expect(locale.toCookie(value)).toStrictEqual({
      name: 'locale',
      value,
      path: '/',
      maxAge: 34560000,
      sameSite: 'lax',
    });
    locale.toCookie(value);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toMatch(/locale\.toCookie\(\).*exceed 4096 bytes \(here 5006\)/);
  });

  it('toCookie() says nothing about a value over 4096 bytes in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(definePrefs({ locale: pref.string() }).locale.toCookie('x'.repeat(5000)).value).toHaveLength(5000);
    expect(warn).not.toHaveBeenCalled();
  });

  it('toCookie() says nothing when Secure is set, is not needed, or in production', () => {
    const ok = definePrefs(
      {
        a: pref.string().options({ sameSite: 'none' }),
        b: pref.string().options({ name: '__Host-b' }),
        c: pref.string().options({ sameSite: 'strict', partitioned: true }),
        d: pref.string().options({ name: 'x__Host-d' }),
      },
      { secure: true },
    );
    for (const p of Object.values(ok)) p.toCookie('1');
    expect(ok.a.toCookie('1').secure).toBe(true);
    prefs.locale.toCookie('de');
    vi.stubEnv('NODE_ENV', 'production');
    definePrefs({ a: pref.string().options({ sameSite: 'none' }) }).a.toCookie('1');
    definePrefs({ a: pref.string().options({ partitioned: true }) }).a.toCookie('1');
    expect(warn).not.toHaveBeenCalled();
  });

  it('builds cookies and the inline script', () => {
    expect(prefs.locale.toCookie('de')).toMatchObject({ name: 'locale', value: 'de' });
    expect(prefsScript(prefs)).toContain('\\"theme\\"');
  });
});
