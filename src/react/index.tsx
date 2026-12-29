import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import type { Pref, PrefSetter, PrefsRecord, PrefsSnapshot, PrefTypes, PrefValues } from '../core/types';
import { reapply } from './reapply';

export type { PrefSetter } from '../core/types';

const Snapshot = createContext<PrefsSnapshot | undefined>(undefined);

// React 18 warns about `useLayoutEffect` during SSR; the effect only matters in the browser.
const useLayout = typeof document == 'undefined' ? useEffect : useLayoutEffect;

/** Handles already checked for a refresh in this page load. */
const seen = new WeakSet<object>();

/**
 * Read and write one pref, like `useState`. Built on `useSyncExternalStore`, so every
 * component using the same pref stays in sync, also across tabs. During SSR and
 * hydration the value comes from the nearest `<PrefsProvider snapshot>`, or the
 * default when there is none.
 *
 * Safari caps cookies written by scripts at 7 days, whatever `maxAge` says. So once
 * per page load the hook re-writes the pref's cookie when it already exists, with the
 * same value: the 7 days then count from the last visit, not the last change. Only a
 * pref whose `maxAge` is longer than 7 days is refreshed, so a short-lived one still
 * expires on time. Only a cookie that holds a valid value exactly as `set()` writes
 * it is refreshed: an invalid or unknown value (another subdomain's, a newer
 * release's) is left alone until `set()`. A pref no hook uses is refreshed only by
 * `set()`. A cookie set by the server (`Set-Cookie`, e.g. middleware writing
 * `pref.toCookie(value)`) is not capped, but this refresh re-writes it from the page,
 * so that only helps a pref no hook reads.
 * @example
 * const [sidebar, setSidebar] = usePref(prefs.sidebar)
 * <button onClick={() => setSidebar((open) => !open)}>Toggle</button>
 */
export function usePref<T, V>(pref: Pref<T, V>): [value: V, setValue: PrefSetter<T, V>] {
  const snapshot = useContext(Snapshot);
  // `get` and `read` cache the parsed value per raw string, so json and custom prefs
  // return the same object until the cookie changes.
  const value = useSyncExternalStore(pref.subscribe, pref.get, () => pref.read(snapshot));
  useEffect(() => {
    if (seen.has(pref)) return;
    seen.add(pref);
    try {
      const current = pref.get() as unknown as T;
      // Only a cookie meant to outlive the cap (a shorter one would never expire for a
      // regular visitor), and only when it holds the very text the write produces: an
      // invalid or unknown value (another subdomain's, a newer release's) reads as the
      // default and must not be overwritten. The same text parses to the same cached
      // value, so the store notifies nobody.
      if (
        current !== undefined &&
        pref.toCookie(current).maxAge > 604800 &&
        ('; ' + document.cookie).split('; ' + pref.name + '=')[1]?.split(';')[0] ===
          encodeURIComponent(pref.toCookie(current).value)
      )
        pref.set(() => current);
    } catch {
      // a codec that throws, or cookies that cannot be written: nothing to refresh
    }
  }, [pref]);
  return [value, pref.set];
}

/**
 * Writes several prefs of a record at once: each key takes what that pref's `set()`
 * takes, a value or an updater of the previous value. Keys left out (or `undefined`)
 * are not touched.
 */
export type PrefsSetter<P extends PrefsRecord> = (patch: {
  [K in keyof P]?: P[K] extends { readonly '~types'?: PrefTypes<infer T, infer V> } ? T | ((prev: V) => T) : never;
}) => void;

/**
 * Read and write several prefs at once: `usePref` for every handle in `prefs` (the
 * record from `definePrefs()`, or any record of its handles), with the same server
 * snapshot, hydration, cross-tab sync and Safari refresh. `values` is typed like
 * `readPrefs()` and stays the same object until one of the prefs changes, so it is safe
 * in dependency arrays. The setter takes a partial patch and passes each entry to that
 * pref's `set()`, in order: a value or an updater of the previous value. An entry set
 * to `undefined` is skipped like a missing key; clear a pref with `reset()`. The setter
 * stays the same function while the record holds the same handles. Like any hook, it
 * needs the same keys on every render.
 * @example
 * const [{ theme, sidebar }, set] = usePrefs(prefs)
 * <button onClick={() => set({ sidebar: (open) => !open, theme: 'dark' })}>Focus</button>
 */
export function usePrefs<P extends PrefsRecord>(prefs: P): [values: PrefValues<P>, setValues: PrefsSetter<P>] {
  const entries = Object.entries(prefs);
  // One `usePref` per key, in the record's order: the hooks run in the same order on
  // every render as long as the keys stay the same.
  const values = entries.map(([key, handle]) => [key, usePref(handle)[0]]);
  return [
    // Keys and values as dependencies: a new object only when a value (or the record's
    // shape) changes. Built with `fromEntries`, so a key named `__proto__` stays a key.
    useMemo(() => Object.fromEntries(values), values.flat()) as PrefValues<P>,
    useMemo(
      () => (patch: Record<string, unknown>) => {
        for (const [key, value] of Object.entries(patch)) if (value !== undefined) prefs[key]!.set(value);
      },
      entries.flat(),
    ),
  ];
}

export interface PrefsProviderProps {
  children?: ReactNode;
  /**
   * Raw pref cookies of the current request, from `snapshotPrefs()`. Hooks render
   * these values during SSR and hydration ("server" mode). Omit it on static pages
   * ("script" mode): hooks then render defaults until hydration ends. A nested
   * provider adds its snapshot to the outer one.
   */
  snapshot?: PrefsSnapshot | undefined;
  /**
   * Inline script from `prefsScript()` (`cookie-prefs/script`). Rendered once as the
   * provider's first child, so place the provider at the top of `<body>`. Only the
   * first value is rendered; a later one is still applied on `<html>`. It runs before
   * paint on the initial document and is inert on the client, so React does not warn
   * about it. The provider applies its reflections again with plain DOM calls, without
   * running it, on mount (React can reset `<html>` attributes on remount), each time
   * the provider renders (React may have written `<html className>` in the same commit,
   * and a server write without CookieStore fires no event) and whenever the tab becomes
   * visible, so reflections also follow changes made in other tabs to
   * prefs that nothing in this tab subscribes to.
   */
  script?: string | undefined;
  /**
   * CSP nonce for the inline script. Rendered on the server only, since browsers hide
   * it after load. The client never runs a script, so it does not need the nonce.
   */
  nonce?: string | undefined;
}

/**
 * Carries the server snapshot to `usePref()` and renders the pre-paint script.
 * Optional in client-only apps. In Next.js App Router use `PrefsProvider` from
 * `cookie-prefs/next` instead, which fills both props for you.
 * @example
 * <PrefsProvider
 *   snapshot={snapshotPrefs(prefs, request.headers.get('cookie'))}
 *   script={prefsScript(prefs)}
 * >
 *   <App />
 * </PrefsProvider>
 */
export function PrefsProvider({ children, snapshot, script, nonce }: PrefsProviderProps): ReactElement {
  const outer = useContext(Snapshot);
  const merged = useMemo(() => (snapshot ? { ...outer, ...snapshot } : outer), [outer, snapshot]);
  useLayout(() => {
    // After every render: React writes `<html className>` when that prop changes (a layout
    // with a class per route) and knows nothing of the classes set here. A new `snapshot`
    // (a server write without CookieStore) arrives with a render too.
    // Nothing is executed: the config is read back from `script` and applied with DOM
    // calls, so neither CSP nor Trusted Types is involved.
    const onVisible = () => {
      if (document.visibilityState == 'visible') reapply(script);
    };
    reapply(script);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  });

  // Only the first script is rendered: it ran (or not) when the page was parsed, the
  // client copy is inert, and new text on a hydrated script is an `innerHTML` write
  // that enforced Trusted Types reject. The live `script` drives the effect above. The
  // `__html` object is kept too: React 19.0 to 19.2 and the canaries of Next 14 / 15
  // compare it by identity and re-write `innerHTML` whenever the provider re-renders.
  const [first] = useState(script && { __html: script });
  // Evaluated per render: on the server there is no `document`.
  const server = typeof document == 'undefined';
  return (
    <Snapshot.Provider value={merged}>
      {first ? (
        <script
          // `text/plain` on the client makes the element a data block: React does not
          // warn about it, and a client-rendered copy never runs. The server copy runs
          // before paint. Both differences are expected during hydration.
          type={server ? 'text/javascript' : 'text/plain'}
          nonce={server ? nonce : undefined}
          suppressHydrationWarning
          dangerouslySetInnerHTML={first}
        />
      ) : null}
      {children}
    </Snapshot.Provider>
  );
}
