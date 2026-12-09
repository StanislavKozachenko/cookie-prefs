// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { definePrefs, pref } from '../../index';
import { apply } from '../reflect';

const html = document.documentElement;

afterEach(() => {
  for (const pair of document.cookie.split('; '))
    if (pair) document.cookie = `${pair.split('=')[0]}=; Max-Age=0; Path=/`;
  for (const name of html.getAttributeNames()) html.removeAttribute(name);
  vi.unstubAllGlobals();
});

/** Attribute mutations of `<html>` made while `run` runs, as a MutationObserver reports them. */
const mutations = (run: () => void) => {
  const observer = new MutationObserver(() => {});
  observer.observe(html, { attributes: true });
  run();
  const records = observer.takeRecords().map((r) => r.attributeName);
  observer.disconnect();
  return records;
};

describe('apply', () => {
  const kind = { light: 'light', dark: 'is-dark', system: 'system' };

  it('writes nothing when every target already holds the value', () => {
    apply(['class', 'data-theme'], kind, 'is-dark');
    expect(html.className).toBe('is-dark');
    expect(mutations(() => apply(['class', 'data-theme'], kind, 'is-dark'))).toEqual([]);
    expect(html.className).toBe('is-dark');
    expect(html.getAttribute('data-theme')).toBe('is-dark');
  });

  it('writes nothing when there is no value and no target holds one', () => {
    html.className = 'keep';
    expect(mutations(() => apply(['class', 'data-theme'], kind, null))).toEqual([]);
    expect(html.className).toBe('keep');
  });

  it('still swaps the class and the attribute when the value changed', () => {
    html.className = 'keep is-dark';
    html.setAttribute('data-theme', 'is-dark');
    apply(['class', 'data-theme'], kind, 'light');
    expect(html.className).toBe('keep light');
    expect(html.getAttribute('data-theme')).toBe('light');
  });

  it('removes another value’s class left next to the current one', () => {
    html.className = 'is-dark light';
    apply(['class'], kind, 'is-dark');
    expect([...html.classList]).toEqual(['is-dark']);
  });

  it('adds the class back after something removed it', () => {
    apply(['class'], kind, 'is-dark');
    html.className = '';
    apply(['class'], kind, 'is-dark');
    expect(html.className).toBe('is-dark');
  });

  it('removes the class and the attribute when the value is gone', () => {
    apply(['class', 'data-theme'], kind, 'is-dark');
    apply(['class', 'data-theme'], kind, null);
    expect(html.className).toBe('');
    expect(html.hasAttribute('data-theme')).toBe(false);
  });

  it('stops at a class classList rejects, also when the current class is already there', () => {
    // The inline script removes `light`, throws on the next class and leaves the later targets alone.
    html.className = 'light';
    apply(['class', 'data-theme'], { light: 'light', dark: 'is dark' }, 'light');
    expect(html.className).toBe('');
    expect(html.hasAttribute('data-theme')).toBe(false);
  });
});

describe('a re-check that finds the same value', () => {
  const make = () =>
    definePrefs({
      theme: pref.enum(['light', 'dark', 'system']).default('system').reflect(['class', 'data-theme']),
      sidebar: pref.boolean().default(true).reflect('data-sidebar'),
      size: pref.number().default(14).reflect('--size'),
    });

  it('leaves <html> untouched when CookieStore reports a change to another cookie', () => {
    const store = new EventTarget();
    vi.stubGlobal('cookieStore', store);
    const prefs = make();
    document.cookie = 'theme=dark';
    const offs = [prefs.theme.subscribe(() => {}), prefs.sidebar.subscribe(() => {}), prefs.size.subscribe(() => {})];
    expect(html.className).toBe('dark');
    expect(
      mutations(() => {
        document.cookie = 'analytics=1';
        store.dispatchEvent(new Event('change'));
      }),
    ).toEqual([]);
    expect(html.className).toBe('dark');
    expect(html.getAttribute('data-theme')).toBe('dark');
    expect(html.getAttribute('data-sidebar')).toBe('true');
    expect(html.style.getPropertyValue('--size')).toBe('14');
    offs.forEach((off) => off());
  });

  it('writes only what changed when CookieStore reports a change to a pref', () => {
    const store = new EventTarget();
    vi.stubGlobal('cookieStore', store);
    const prefs = make();
    const offs = [prefs.theme.subscribe(() => {}), prefs.sidebar.subscribe(() => {})];
    expect(
      mutations(() => {
        document.cookie = 'sidebar=false';
        store.dispatchEvent(new Event('change'));
      }),
    ).toEqual(['data-sidebar']);
    expect(html.getAttribute('data-sidebar')).toBe('false');
    expect(html.className).toBe('system');
    offs.forEach((off) => off());
  });
});
