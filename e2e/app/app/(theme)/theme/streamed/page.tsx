import { Suspense } from 'react';
import { ThemePanel } from '../ThemePanel';

export const dynamic = 'force-dynamic';

/** Streamed after the provider has hydrated and resolved the theme. */
async function Late() {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return <ThemePanel />;
}

export default function Page() {
  return (
    <main>
      <h1>Theme preset, streamed</h1>
      <Suspense fallback={<p data-testid="wait">wait</p>}>
        <Late />
      </Suspense>
    </main>
  );
}
