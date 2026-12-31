import { ThemePanel } from '../../../(theme)/theme/ThemePanel';

// Loaded in a sandboxed iframe: no `<Link>`, whose prefetches are cross-origin requests from an opaque origin.
export default function Page() {
  return (
    <main>
      <ThemePanel />
    </main>
  );
}
