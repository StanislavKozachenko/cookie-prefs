'use client';

import { useRouter } from 'next/navigation';

/** Renders the route again on the server, `<html className>` from `getTheme()` included. */
export function RefreshButton() {
  const router = useRouter();
  return <button data-testid="refresh" onClick={() => router.refresh()}>refresh</button>;
}
