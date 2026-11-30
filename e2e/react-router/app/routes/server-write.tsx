import { useEffect, useState } from 'react';
import { data, Form } from 'react-router';
import { readPrefs, type CookieInit } from 'cookie-prefs';
import { usePref } from 'cookie-prefs/react';
import type { Route } from './+types/server-write';
import { prefs } from '../prefs';

// The `Set-Cookie` header of a pref cookie, as in docs/core.md: `toCookie()` leaves the value unencoded.
const setCookie = ({ name, value, path, maxAge, sameSite, domain, secure, partitioned }: CookieInit) =>
  `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${maxAge}; SameSite=${sameSite}` +
  (domain ? `; Domain=${domain}` : '') +
  (secure ? '; Secure' : '') +
  (partitioned ? '; Partitioned' : '');

export function loader({ request }: Route.LoaderArgs) {
  return readPrefs(prefs, request.headers.get('cookie'));
}

// A server write outside Next.js: there is no cookie API, only the headers of the response. One header per cookie.
export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const headers = new Headers();
  headers.append('Set-Cookie', setCookie(prefs.locale.toCookie(String(form.get('locale')))));
  headers.append('Set-Cookie', setCookie(prefs.density.toCookie('compact')));
  return data(null, { headers });
}

export default function ServerWrite({ loaderData }: Route.ComponentProps) {
  const [locale] = usePref(prefs.locale);
  const [density] = usePref(prefs.density);
  const [hydrated, setHydrated] = useState('no');
  useEffect(() => setHydrated('yes'), []);

  return (
    <main>
      <h1>Server write</h1>
      <p>hydrated: <span data-testid="hydrated">{hydrated}</span></p>
      <p>loader locale: <span data-testid="loader-locale">{loaderData.locale ?? ''}</span></p>
      <p>loader density: <span data-testid="loader-density">{loaderData.density}</span></p>
      <p>locale: <span data-testid="locale">{locale ?? ''}</span></p>
      <p>density: <span data-testid="density">{density}</span></p>
      <Form method="post">
        <input type="hidden" name="locale" value={'pt BR; "x"=\u00e9'} />
        <button data-testid="action-write" type="submit">write on the server</button>
      </Form>
    </main>
  );
}
