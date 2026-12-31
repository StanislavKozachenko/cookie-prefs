# Theme preset and migration from next-themes

`cookie-prefs/theme`: an API-compatible replacement for next-themes that stores the choice in a cookie. Back to the [README](../README.md).

## Migration

```diff
- import { ThemeProvider, useTheme } from 'next-themes'
+ import { ThemeProvider, useTheme } from 'cookie-prefs/theme'
```

```tsx
// app/layout.tsx
import { ThemeProvider } from 'cookie-prefs/theme'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
```

```tsx
'use client'
import { useTheme } from 'cookie-prefs/theme'

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  return <button onClick={() => setTheme(resolvedTheme == 'dark' ? 'light' : 'dark')}>{theme}</button>
}
```

In the Pages Router, render the provider in `pages/_app.tsx`:

```tsx
// pages/_app.tsx
import type { AppProps } from 'next/app'
import { ThemeProvider } from 'cookie-prefs/theme'

export default function App({ Component, pageProps }: AppProps) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
      <Component {...pageProps} />
    </ThemeProvider>
  )
}
```

React hydrates only `#__next` there, so `<html>` needs no `suppressHydrationWarning`. A page can force its theme as with next-themes (`forcedTheme={Component.theme}`), and `getServerSideProps` can read the stored one with [`readTheme(req.headers.cookie)`](#reading-the-theme-on-the-server). The end-to-end tests cover this on Next.js 14, 15 and 16.

Props and `useTheme` fields keep their next-themes names and defaults (`theme`, `setTheme`, `resolvedTheme`, `systemTheme`, `themes`, `forcedTheme`). The theme is stored in a cookie named `storageKey` (default `theme`), so the server can read it; the provider does not server-render the theme itself, the inline script applies it before paint and the route stays static.

### Check the props you pass

The swap is normally the import alone. How each prop compares:

| next-themes                 | here                                                                                              |
| --------------------------- | ------------------------------------------------------------------------------------------------- |
| `attribute="class"` or `"data-*"` | Same, and the types accept nothing else: `attribute` is a union, not a string                |
| `themes`, `defaultTheme`, `enableSystem` | Same, including the `'system'` default when `enableSystem` is on                        |
| `forcedTheme`               | Same: a provider prop, and a nested provider does not open a second theme scope there either       |
| `storageKey`                | Same, and it names the cookie: changing it stops the old value from being found                    |
| `disableTransitionOnChange`, `enableColorScheme`, `scriptProps`, `nonce` | Same                                     |
| `value`                     | Same for the themes it maps, and the inline script applies it to `data-*` too. A theme it does not map is written by its own name, where next-themes' client writes no class or attribute |
| `themeColor` (1.0 beta)     | `<ThemeColor colors={...} />` from `cookie-prefs/theme/color`, inside `ThemeProvider`              |

`cookie` is the one prop next-themes does not have: `path`, `domain`, `maxAge`, `sameSite`, `secure` and `partitioned` of the theme cookie, with the same defaults as any other pref. When you add or change `domain`, `path` or `partitioned` on a site that already stores themes in a cookie, change `storageKey` too: the old cookie would [hide the new one](core.md#cookie-options-and-defaults), and returning visitors could not switch the theme.

```tsx
// one theme for all subdomains
<ThemeProvider cookie={{ domain: 'example.com' }}>
// inside a cross-site iframe
<ThemeProvider cookie={{ sameSite: 'none', secure: true, partitioned: true }}>
```

### Verify on a hard load

1. Keep a theme set to a non-default value, then hard-reload with the cache disabled and a throttled network. `<html>` carries the class or `data-*` attribute before the first paint; there is no flash of the default theme.
2. `document.cookie` holds `<storageKey>=<theme>`, and `localStorage.getItem('<storageKey>')` is `null`: the old value was moved once and removed.
3. Switch the theme in two tabs: the other tab follows without a reload, with no page-level code for it.
4. If you opted into the server read, a Server Component that awaits `getTheme({ themes })` gets the stored theme. It gets `defaultTheme` (`'system'` unless you change it) when there is no valid cookie, which includes the first request after the move, and `'system'` is never resolved there.
5. Under a strict CSP, pass the same `nonce` to the provider and confirm there is no violation; the checks are in [security notes](security.md).

### Rolling back

The choice is in a cookie, and the `localStorage` copy was removed. Rolling back to next-themes therefore starts from its default theme: copy the cookie value into `localStorage[storageKey]` before you remove the provider if existing users must keep the choice.

### What does not carry over

- A theme forced for one section of the page: `forcedTheme` belongs to the provider, and a nested provider passes through to the one above.
- The `themeColor` prop of the 1.0 beta: use `ThemeColor`, which applies the colour before paint and does not rewrite the page's own tags.
- `theme`, `resolvedTheme` and `systemTheme` during SSR and hydration: they are `undefined` until the effect runs, so a component that reads them must handle that instead of the next-themes mounted guard.

## Reading the theme on the server

Opt-in, in entries of their own, so the client `cookie-prefs/theme` bundle and apps that do not import them are unchanged. Both return the stored theme exactly as `useTheme().theme` holds it after hydration for the same cookie and the same options: a name the provider does not list, or a malformed cookie, reads as `defaultTheme`.

```tsx
// app/layout.tsx (Next.js App Router)
import { ThemeProvider } from 'cookie-prefs/theme'
import { getTheme } from 'cookie-prefs/theme/next'

const themes = ['light', 'dark'] as const

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = await getTheme({ themes }) // 'light' | 'dark' | 'system'
  return (
    <html lang="en" className={theme == 'system' ? undefined : theme} suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" themes={[...themes]}>{children}</ThemeProvider>
      </body>
    </html>
  )
}
```

```ts
// any other server (React Router / Remix loader, a Request handler, Express; `req.headers.cookie` in getServerSideProps)
import { readTheme } from 'cookie-prefs/theme/server'

const theme = readTheme(request.headers.get('cookie'), { themes: ['light', 'dark'] })
```

- Pass the options the provider gets (`themes`, `enableSystem`, `storageKey`, `defaultTheme`, `value`), or the same props object: other props are ignored. With `themes` as a literal list the result is typed as those names plus `'system'`.
- `'system'` is returned as is: only the browser knows the OS scheme, so render no class for it and let the inline script resolve it.
- `forcedTheme` is not applied; use `forcedTheme ?? theme` where a page forces one.
- Reading request cookies makes the route dynamic, so it does not fit static rendering. With Cache Components, which new Next.js 16 apps have on, a layout that calls it as above fails the build until it has `export const instant = false`, because `<html>` cannot be wrapped in `<Suspense>` (see [Cache Components](nextjs.md#cache-components)). That is why the provider is script-only by default; use these only where the route is dynamic anyway.
- The inline script still runs and stays the source of truth before hydration, and `<html>` needs `suppressHydrationWarning` as before.
- `getTheme()` reads the request like `getPrefs` (the `Cookie` header as the browser sends it, plus a theme cookie written earlier in the same request by a Server Function or middleware). It is async and works on Next.js 14, 15 and 16. Server Components are not refreshed by `setTheme()`: call `router.refresh()` when server output depends on the theme.
- Right after a move from next-themes, the first request has no cookie yet (the value is still in `localStorage`), so the server sees the default until the client has moved it.

## Browser UI colour (`theme-color`)

`<meta name="theme-color">` colours the browser UI where the browser uses it (Safari, Chrome on Android, the title bar of installed apps). `ThemeColor` keeps it in sync with the theme. Opt-in, in an entry of its own, so `cookie-prefs/theme` and apps that do not import it are unchanged.

```tsx
// app/layout.tsx
import { ThemeProvider } from 'cookie-prefs/theme'
import { ThemeColor } from 'cookie-prefs/theme/color'

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class">
          <ThemeColor colors={{ light: '#ffffff', dark: '#0a0a0a' }} />
          {children}
        </ThemeProvider>
      </body>
    </html>
  )
}
```

- `colors` maps a theme name to any CSS colour, keyed like `themes`: custom themes and `value` keys too (by name, not by DOM value). The colour is the one of the theme shown: `forcedTheme` first, `system` resolved from the OS scheme and following its changes, the stored choice otherwise. It follows `setTheme()` and other tabs.
- Render it once, inside `ThemeProvider`, anywhere among its children. It renders a small inline script and nothing visible; pass it the same `nonce` as the provider under a strict CSP.
- No flash on a hard load: the inline script runs before paint, reads the provider script's settings from the page and resolves the theme exactly as the provider's script does (cookie, then a next-themes value in `localStorage`, `defaultTheme`, `forcedTheme`, `system`), so no provider prop has to be repeated. After hydration it follows `useTheme()`. No request API is read: routes stay static and Cache Components work.
- It owns one tag, `<meta name="theme-color" property="cookie-prefs">`, without `media`, and keeps it before every other theme-color tag, so the browser uses it. Tags the page renders itself (Next.js `viewport.themeColor`, with or without `media`) are left in place and untouched: they apply to a theme without a colour (the owned tag is removed then) and when JavaScript is off. Keeping `viewport.themeColor` as that fallback or dropping it are both fine; the owned tag stays first across client navigations that replace the page's tags.
- In the Pages Router, on Next.js 14, do not also render a theme-color `<meta>` with `next/head`: on a client-side navigation it removes the owned tag, or puts its own before it. Without such a tag, and on Next.js 15 and 16 with or without one, `ThemeColor` works there too.
- Colours are used as written: `var(--x)` is not resolved.
- next-themes 1.0 beta has a `themeColor` prop instead; its map moves to `colors`. It is applied before hydration here, and it does not rewrite the page's own tags.
- React 18 apps that hydrate the whole document outside the Next.js App Router (React renders `<head>`): do not also render a theme-color `<meta>` there with React. The owned tag goes before it, and React 18 hydrates `<head>` children by position: it takes the owned tag for its own `<meta>`, logs the development warning that the `content` prop did not match, and may later rewrite or remove the tag until `ThemeColor` next updates it. The colour shown stays right and nothing else breaks. Without such a tag the owned tag is appended to `<head>`, which React 18 hydrates without a warning. React 19, and every Next.js App Router version, is unaffected. Both cases are tested on React 18 and 19.

## Differences from next-themes

- The choice is stored in a cookie, not in `localStorage`.
- Existing users keep their theme: when there is no cookie yet and `localStorage[storageKey]` holds a valid theme, it is moved to the cookie once and then removed from `localStorage`. Rolling back to next-themes therefore starts from its default instead of keeping the choice.
- Invalid stored values and invalid `setTheme` names fall back to or keep a valid theme; next-themes applies any string.
- `value` is applied the same way by the script and by the client; next-themes' script ignores it for `data-*` attributes.
- A forced `'system'` is resolved by the script too, and `color-scheme` is set the same way before and after hydration.
- `theme`, `resolvedTheme` and `systemTheme` are `undefined` during SSR and hydration and resolve right after. next-themes returns the `localStorage` value during hydration and so needs a mounted guard to avoid a mismatch.
- Only `class` and `data-*` attributes are supported (enforced by the types).
- With cookies blocked in the browser, `setTheme()` changes nothing and the theme stays the default. next-themes switches it until the next load.
- Other tabs are followed through the core (CookieStore, or BroadcastChannel) instead of the `storage` event.
- The inline script is fixed source rather than a stringified function, and renders without the React 19 script warning.
- The stored theme can be read on the server with `getTheme()` / `readTheme()` (see above); next-themes has no server helper.
- `theme-color` is managed by the opt-in `ThemeColor` (see above), not by a provider prop.

See also [security and platform notes](security.md) for the nonce, Trusted Types and the Safari cap.
