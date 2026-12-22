import Head from 'next/head';
import Link from 'next/link';
import { ThemePanel } from '../../app/(theme)/theme/ThemePanel';

// Statically rendered.
export default function Page() {
  return (
    <main>
      <Head>
        <title>Pages Router</title>
        <meta name="theme-color" content="#111111" />
      </Head>
      <h1>Pages Router: static page</h1>
      <ThemePanel />
      <Link prefetch={false} href="/pages-router/server" data-testid="to-server">server</Link>{' '}
      <Link prefetch={false} href="/pages-router/forced" data-testid="to-forced">forced</Link>
    </main>
  );
}
