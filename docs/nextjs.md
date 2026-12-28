# Next.js guide

`cookie-prefs/next`: `PrefsProvider` modes, refreshing server output, nonce and how request cookies are read. Back to the [README](../README.md).

`cookie-prefs/next` is a server-only entry for the App Router with two exports, `PrefsProvider` (an async Server Component) and `getPrefs`; see the Quick start in the README. Both read the request's raw `Cookie` header and parse it the way the browser parses `document.cookie` (the first of duplicate cookies wins, quotes are stripped), so the server never disagrees with what the inline script already put on `<html>`. A pref cookie set or deleted earlier in the same request (in a Server Action or in middleware) is taken from `cookies()` instead, so `getPrefs` and `mode="server"` see it in that same response.

## Modes

`PrefsProvider` takes a `mode`:

| `mode`               | Route           | Hooks during SSR and hydration |
| -------------------- | --------------- | ------------------------------ |
| `"script"` (default) | stays static    | render the defaults            |
| `"server"`           | becomes dynamic | render the exact cookie values |

In `script` mode the inline script has already put the right attributes on `<html>`, so anything visible before hydration must come from those attributes and CSS (see [Reflection](reflection.md)), not from the value a hook returns. After hydration hooks switch to the cookie value. Use `mode="server"` when the app is dynamic anyway and you want exact server-rendered output:

```tsx
<PrefsProvider prefs={prefs} mode="server">{children}</PrefsProvider>
```

Put `suppressHydrationWarning` on `<html>`: the inline script changes its attributes before React hydrates.

### Cache Components

`create-next-app` sets `cacheComponents: true` in the `next.config.ts` of new Next.js 16 apps. Reading request cookies outside `<Suspense>` then fails the build ("encountered uncached or runtime data during prerendering"):

- `mode="script"` reads none and works as it is.
- Call `getPrefs` in a component inside `<Suspense>`, as in the Quick start in the README: the rest of the page stays static.
- `mode="server"`, and [`getTheme`](theme.md#reading-the-theme-on-the-server) in the root layout, cannot be wrapped that way. Add `export const instant = false` to that layout: its routes are then rendered on every request.

## Refreshing server output

Client writes do not re-render Server Components. When server output depends on a pref, refresh after writing:

```tsx
'use client'
import { useRouter } from 'next/navigation'
import { usePref } from 'cookie-prefs/react'
import { prefs } from './prefs'

export function DensityToggle() {
  const router = useRouter()
  const [density, setDensity] = usePref(prefs.density)
  return (
    <button
      onClick={() => {
        setDensity(density == 'cozy' ? 'compact' : 'cozy')
        router.refresh()
      }}
    >
      {density}
    </button>
  )
}
```

## Server writes and hooks

A pref written on the server with `toCookie()` (a Server Action, middleware) is not announced to client hooks. Where the CookieStore API exists, the store receives its `change` event, re-reads `document.cookie`, and updates hooks and the `<html>` reflection. Elsewhere (Safari before 18.4, Firefox before 140) hooks and the reflection keep the old value until the tab becomes visible again (the store then re-reads `document.cookie` for every subscribed pref, which includes every pref a hook uses, and `PrefsProvider` re-applies the reflection of the others) or the page re-renders with a new snapshot (`mode="server"`). When the UI must update immediately, also call the client `set()`.

### Values with a percent sign in middleware

Next.js 14, 15 and 16 URI-decode the value of a cookie set on a middleware (`proxy`) response twice when they pass it on to the same request. A value that contains `%` then reaches `getPrefs` and `mode="server"` changed (`%2F` becomes `/`), and one with a bare `%`, such as `50%`, makes that request fail with `URIError: URI malformed` and a 500. The cookie the browser gets is correct. It matters mostly for `pref.string()`, `pref.json()` and `pref.custom()`: write values that may hold a `%` in a Server Action or on the client instead, or append the `Set-Cookie` header yourself (the `setCookie` helper in the [core guide](core.md#builders)), in which case the same request still reads the old value.

## Nonce

Pass a CSP nonce with `<PrefsProvider prefs={prefs} nonce={nonce}>`, for example from `(await headers()).get('x-nonce') ?? undefined` (`get()` returns `string | null`, the prop takes `string | undefined`). See also [security and platform notes](security.md).

Outside Next.js, see [Core and React guide](core.md).
