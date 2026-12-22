import Link from 'next/link';
import { ThemePanel } from '../../app/(theme)/theme/ThemePanel';

export default function Page() {
  return (
    <main>
      <h1>Pages Router: forced dark</h1>
      <ThemePanel />
      <Link prefetch={false} href="/pages-router" data-testid="to-static">static</Link>
    </main>
  );
}
Page.theme = 'dark';
