import { useEffect, useState } from 'react';
import { definePrefs, pref } from 'cookie-prefs';
import type { Route } from './+types/dev-checks';

// What cookie-prefs checks in development only: `definePrefs()` throws for a cookie name no read path would find,
// and `set()` warns when the browser dropped the cookie (name and value over 4096 bytes). A production build does
// neither. tests/react-router/dev-checks.spec.ts runs this page on the Vite dev server and on the production server.
const emptyName = () => {
  try {
    definePrefs({ a: pref.string().options({ name: '' }) });
    return 'accepted';
  } catch {
    return 'throws';
  }
};

const { big } = definePrefs({ big: pref.string().default('unset') });

export function loader() {
  return { emptyName: emptyName() };
}

export default function DevChecks({ loaderData }: Route.ComponentProps) {
  const [client, setClient] = useState('');
  const [value, setValue] = useState('');
  const [hydrated, setHydrated] = useState('no');
  useEffect(() => {
    setClient(emptyName());
    setHydrated('yes');
  }, []);

  return (
    <main>
      <h1>Development checks</h1>
      <p>hydrated: <span data-testid="hydrated">{hydrated}</span></p>
      <p>empty cookie name on the server: <span data-testid="server-empty-name">{loaderData.emptyName}</span></p>
      <p>empty cookie name in the browser: <span data-testid="client-empty-name">{client}</span></p>
      <p>big after set: <span data-testid="big">{value}</span></p>
      <button
        data-testid="set-big"
        onClick={() => {
          big.set('x'.repeat(5000));
          setValue(big.get());
        }}
      >
        write 5000 characters
      </button>
    </main>
  );
}
