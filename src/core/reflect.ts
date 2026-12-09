import type { Kind } from './builder';

/**
 * Reflection config of one pref, shared by the client and the inline script of
 * `cookie-prefs/script`: cookie name, targets, kind, and the DOM string of the default
 * (`null` removes).
 */
export type Reflection = [
  name: string,
  targets: readonly string[],
  kind: Kind | undefined,
  fallback: string | null,
];

/**
 * DOM string of a parsed value; `null` when there is none. For string and number
 * prefs it is the cookie's text as is: reflecting a free-form `pref.string()` lets
 * whoever can set the cookie (another subdomain, the user) choose that attribute or
 * CSS variable value, so reflect only values you would accept from them.
 */
export const domOf = (kind: Kind | undefined, value: unknown): string | null =>
  value == null
    ? null
    : typeof kind == 'object'
      ? (kind[value as string] ?? null)
      : String(value);

/**
 * Mirror a DOM string on `<html>` step by step like the inline script
 * (`src/script/index.ts`), including its one `try` per pref: an invalid class or
 * attribute name stops the targets after it. Never throws.
 *
 * A class or attribute that already holds the value is not written again. The store
 * calls this on every re-check, and CookieStore starts one for a change to any cookie
 * the page can read: removing and re-adding the class there made Chromium recalculate
 * the style of the whole document each time, and every write reached the page's
 * MutationObservers. A class list with a token `classList` rejects (empty, or with
 * whitespace) is never taken as up to date, so it still stops at that token.
 */
export const apply = (targets: readonly string[], kind: Kind | undefined, s: string | null) => {
  const h = document.documentElement;
  const list = h.classList;
  try {
    for (const t of targets)
      if (t == 'class') {
        let same = s == null || list.contains(s);
        for (const k in kind as object) {
          const c = (kind as Record<string, string>)[k]!;
          same &&= /^\S+$/.test(c) && (c == s || !list.contains(c));
        }
        if (!same) {
          for (const k in kind as object) list.remove((kind as Record<string, string>)[k]!);
          if (s != null) list.add(s);
        }
      } else if (t[0] == '-') {
        if (s == null) h.style.removeProperty(t);
        else h.style.setProperty(t, s);
      } else if (s == null) h.removeAttribute(t);
      else if (h.getAttribute(t) != s) h.setAttribute(t, s);
  } catch {
    // like the script: leave the rest of this pref as is
  }
};
