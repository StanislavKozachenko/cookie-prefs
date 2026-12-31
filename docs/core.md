# Core and React guide

Builders, handles and server helpers of `cookie-prefs`, and `cookie-prefs/react` outside Next.js. Back to the [README](../README.md).

## Builders

`pref.enum([...])`, `pref.boolean()`, `pref.number()`, `pref.string()`, `pref.json(schema)` and `pref.custom({ parse, serialize })`. Each takes `.default(value)` (removes `undefined` from the read type) and `.options({ name, path, maxAge, ... })`; enum, boolean, number and string also take `.reflect(...)` (see [Reflection](reflection.md)), and enums take `.migrate({ old: 'current' })` (see [Renamed enum values](#renamed-enum-values)).

`pref.json` requires a synchronous [Standard Schema](https://standardschema.dev) validator (zod, valibot, arktype), because cookies are user-controlled input. Writes take the schema's input type, reads return its output. For anything else use `pref.custom`.

> **Do not pass an async schema.** It always reads as the default, and with zod an async check that rejects (`.refine(async ...)` whose lookup throws, not one that resolves to `false`) leaves an unhandled promise rejection, which ends a Node process that has no `unhandledRejection` handler. The rejected promise is zod's own, so neither cookie-prefs nor a `try` around the read can catch it, and any request with a cookie that reaches the check can trigger it. Keep the schema synchronous and run async checks on the value you read.

```ts
import { definePrefs, pref, readPrefs } from 'cookie-prefs'
import * as z from 'zod'

export const prefs = definePrefs(
  {
    density: pref.enum(['compact', 'cozy']).default('cozy'),
    columns: pref.json(z.array(z.string())).default([]),
  },
  { prefix: 'app.' }, // cookie names become `app.density`, `app.columns`
)

// In the browser, outside React too
prefs.density.get()                         // 'cozy', read from document.cookie
prefs.density.set('compact')                // writes the cookie, notifies subscribers and other tabs
prefs.density.set((d) => (d == 'cozy' ? 'compact' : 'cozy'))
prefs.density.reset()                       // deletes the cookie, back to the default
const stop = prefs.density.subscribe((density) => {}) // returns an unsubscribe function

// On any server (request handler, middleware, Remix loader, Astro)
const values = readPrefs(prefs, request.headers.get('cookie')) // { density, columns }, typed
prefs.density.read(request.cookies)         // one pref; accepts a header string, a cookie store or a map
response.cookies.set(prefs.density.toCookie('compact')) // Next.js; for Express and plain headers see below
```

Clearing is `reset()`, never `set(undefined)`. `set()` and `reset()` do nothing on the server and `get()` returns the default there: use `read()` or `getPrefs()` instead.

Browsers drop a cookie they do not accept without an error, and `set()` then changes nothing: a name and value over 4096 bytes together (the value is URI-encoded, so JSON grows about threefold: keep `pref.json` values small), a `__Host-` prefix, `SameSite=None` or `Partitioned` without `Secure`, a `__Host-` prefix with a `domain` or a `path` other than `/`, a `domain` the page is not on. A cookie of the same name from a longer `path` or another `domain` can also hide the one just written. In development `set()` reads the cookie back and warns once per pref when it does not hold the written value; production builds carry no check. A stored value longer than 4096 characters reads as the default on both the server and the client, and `snapshotPrefs()` leaves it out, so the snapshot never disagrees with `read()`.

Treat the values you read as read-only. In the browser `get()` and `read()` return the same object for the same cookie to every caller (that keeps `usePref` from re-rendering), so mutating a `json` or `custom` value changes it for everyone until the cookie changes; copy it and `set()` the copy instead. On the server every `read()` parses again, so one request never sees another's value. A `.default()` value is returned as is, on the server too: never mutate it.

`subscribe()` listeners run synchronously, in subscription order, and only when the value changed. A listener that throws does not stop the others and never makes `set()` throw; its error is thrown again from a timer, so it still reaches `window.onerror` and error monitoring. Subscribing the same function twice registers it once.

Other tabs' writes reach subscribers at once (CookieStore `change` events, or a `BroadcastChannel` message where CookieStore is missing; the message can arrive before the cookie, so the tab also re-checks over the next few seconds). A change nothing announces, such as a server `Set-Cookie` without CookieStore or a write from a tab on a sibling subdomain, is picked up when the tab becomes visible again.

`toCookie()` returns the cookie as `{ name, value, path, maxAge, sameSite, ... }`, which Next.js `cookies().set()` accepts. Its `value` is not URI-encoded: frameworks encode on set, but if you write a raw `Set-Cookie` header yourself, pass the value through `encodeURIComponent`. `maxAge` is in seconds, like the `Max-Age` attribute; Express `res.cookie` takes milliseconds, so multiply it there:

```ts
const { name, value, maxAge, ...options } = prefs.density.toCookie('compact')
res.cookie(name, value, { ...options, maxAge: maxAge * 1000 })
```

A handler that returns a Fetch `Response` (a React Router or Remix action, Hono, a Worker) has no cookie API to pass that object to, only headers. Write the `Set-Cookie` header from the same fields, encoding the value:

```ts
import type { CookieInit } from 'cookie-prefs'

const setCookie = ({ name, value, path, maxAge, sameSite, domain, secure, partitioned }: CookieInit) =>
  `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${maxAge}; SameSite=${sameSite}` +
  (domain ? `; Domain=${domain}` : '') +
  (secure ? '; Secure' : '') +
  (partitioned ? '; Partitioned' : '')

// React Router action
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData()
  const headers = new Headers()
  headers.append('Set-Cookie', setCookie(prefs.locale.toCookie(String(form.get('locale')))))
  return data(null, { headers })
}
```

`name` is already encoded and the other fields need no encoding. Each cookie is a header of its own: call `headers.append` once per pref, never join them with commas. `toCookie()` sets `secure` only when the pref's options do, so on a server add `secure: true` there for an HTTPS-only site. `SameSite=None`, `Partitioned` and the `__Host-` and `__Secure-` name prefixes require it: browsers drop such a cookie without `Secure` and the server is never told, so in development `toCookie()` warns once per pref when it builds one on the server. It also warns once per pref about a `__Host-` name with a `domain` or a `path` other than `/`, which browsers drop too, and, with the size, when the name and the encoded value exceed 4096 bytes, and returns the value unchanged. React Router calls the loaders again after an action, and that request already carries the new cookie; hooks on the page follow as described in [Server writes and hooks](nextjs.md#server-writes-and-hooks). The `server-write` route of [`e2e/react-router/`](../e2e/react-router/) does exactly this.

## Renamed enum values

When an enum value is renamed or removed, every cookie that still holds it would read as the default. `.migrate()` maps old names to current values instead:

```ts
density: pref
  .enum(['compact', 'comfortable'])
  .default('comfortable')
  .migrate({ cozy: 'comfortable' })
  .reflect('class'),
```

A cookie holding `cozy` then reads as `'comfortable'` everywhere: `get()`, `read()`, `readPrefs`, `getPrefs`, hooks hydrating from a snapshot (`snapshotPrefs` keeps the raw `cozy`, which reads as `'comfortable'` on both sides), `.reflect()` and the pre-paint script, which sets the `comfortable` class before first paint. Reads never write: the cookie keeps `cozy` until the next `set()`, which writes the current name (`set((d) => d)` is enough). In Safari, which caps script-written cookies at 7 days, the once-per-page-load refresh of `usePref` re-writes only a cookie that already holds the exact current text, so a cookie with an old name is not refreshed and expires on its own schedule unless something calls `set()`.

- Enums only. Each value must be a current value, and a key must not be one: TypeScript rejects both. In JavaScript, a key that is a current value is ignored (a current value always reads as itself) and a key mapped to anything else reads as the default.
- One level: `{ cozy: 'comfortable' }`, not chains like `a → b → c`. Map every old name straight to its current value.
- `.values` stays the list of current values. Calling `.migrate()` again adds to the map; like the other builder methods it returns a new builder and chains in any order.

## Cookie options and defaults

`Path=/`, `SameSite=Lax`, `Max-Age` of 400 days (the cap browsers enforce; every write refreshes it), no `Domain`, and `Secure` added automatically on `https:` pages for browser writes. `toCookie()` omits `Secure` unless you set it. Change them for all prefs in `definePrefs(shape, options)` or per pref with `.options()`. An option set to `undefined` (or `null` in JavaScript) counts as not set and falls through to the earlier `.options()`, then the `definePrefs` options, then the default, so a conditional such as `{ domain: isProd ? 'example.com' : undefined }` is safe. `prefix: '__Host-'` opts into a cookie prefix and also needs `secure: true`, the default `path` and no `domain`.

> **Changing `domain`, `path` or `partitioned` of a pref that is already in use needs a new cookie name.** To a browser a cookie with another `domain` or `path` is another cookie, and in Chromium so is a partitioned one, so visitors who have the old one then hold two of the same name, and the old one is usually read first: `set()` and `setTheme()` seem to do nothing for them, for up to 400 days. Change the name in the same release, with `.options({ name })`, another `prefix`, or `storageKey` for the theme. These visitors start from the default once.

## `cookie-prefs/react` outside Next.js

`usePref(pref)` returns `[value, setValue]`. Every component using the same pref stays in sync, also across tabs.

`usePrefs(prefs)` reads several at once: pass the record from `definePrefs` or any record of its handles. The package is ESM with `sideEffects: false`, so apps that do not use it do not ship it.

```tsx
import { usePrefs } from 'cookie-prefs/react'

const [{ theme, sidebar }, set] = usePrefs(prefs)
set({ sidebar: (open) => !open, theme: 'dark' }) // partial patch, one re-render
```

It calls `usePref` for every handle, so SSR, hydration, cross-tab sync and the Safari refresh work exactly the same. `values` is typed like `readPrefs` and stays the same object until one of its prefs changes, so it is safe in dependency arrays. The setter passes each entry of the patch to that pref's `set()`: a value or an updater of the previous value, in the patch's order. Keys left out, and entries set to `undefined`, are not touched; clear a pref with `reset()`. The setter is the same function on every render while the record holds the same handles, even when the record is a new object literal each time. Like any hook, it needs the same keys on every render.

Outside Next.js (Vite, Remix, TanStack Start), wrap the app once so the server render sees the request's cookies and the pre-paint script is emitted:

```tsx
import { snapshotPrefs } from 'cookie-prefs'
import { PrefsProvider } from 'cookie-prefs/react'
import { prefsScript } from 'cookie-prefs/script'

<PrefsProvider snapshot={snapshotPrefs(prefs, cookieHeader)} script={prefsScript(prefs)} nonce={nonce}>
  <App />
</PrefsProvider>
```

`prefsScript(prefs)` from `cookie-prefs/script` returns the source of the pre-paint script that applies every `.reflect()` declaration (`''` when no pref reflects); it has its own entry so apps that do not render it do not ship it. `snapshot` holds only the raw cookies of your prefs and is serializable. Omit it for a static page: hooks then render defaults until hydration ends. Place the provider at the top of `<body>`.

The client must hydrate with the same snapshot the server rendered with: pass it down (loader data, serialized props, an inline JSON script) and give it to the client `PrefsProvider`. During SSR and hydration `usePref` (and so `usePrefs`) returns the value from the nearest provider's `snapshot`, or the default when there is none. Without the snapshot on the client, hooks render defaults while the server HTML holds the cookie values, and React reports a hydration mismatch. The pre-paint script changes `<html>` attributes before hydration, so put `suppressHydrationWarning` on `<html>` (in the Pages Router, in `_document`).

In React Router 7 and 8 (framework mode, SSR), compute the snapshot in the root loader and render the provider in the root `Layout`, which renders `<html>` and `<body>`. `Layout` also renders the error boundary, so it reads the loader data with `useRouteLoaderData('root')`, which is `undefined` when the loader threw: the provider then renders defaults.

```tsx
// app/root.tsx
export function loader({ request }: Route.LoaderArgs) {
  return { snapshot: snapshotPrefs(prefs, request.headers.get('cookie')) }
}

export function Layout({ children }: { children: React.ReactNode }) {
  const data = useRouteLoaderData<typeof loader>('root')
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <Meta />
        <Links />
      </head>
      <body>
        <PrefsProvider snapshot={data?.snapshot} script={prefsScript(prefs)}>
          {children}
        </PrefsProvider>
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}
```

Other loaders read values with `readPrefs(prefs, request.headers.get('cookie'))`. The snapshot only serves the server render and hydration: afterwards hooks read `document.cookie`, so the root loader does not need to run again on client-side navigations. [`e2e/react-router/`](../e2e/react-router/) is this setup as a working app, tested in Chromium, Firefox and WebKit.

In the Pages Router, compute the snapshot in `getServerSideProps` and pass it to the provider in `_app`.

See also: [Next.js guide](nextjs.md), [security and platform notes](security.md).
