import type { GetServerSideProps } from 'next';
import Head from 'next/head';
import Link from 'next/link';
import { readTheme } from 'cookie-prefs/theme/server';
import { ThemePanel } from '../../app/(theme)/theme/ThemePanel';

export const getServerSideProps: GetServerSideProps<{ stored: string }> = async ({ req }) => ({
  props: { stored: readTheme(req.headers.cookie) },
});

export default function Page({ stored }: { stored: string }) {
  return (
    <main>
      <Head>
        <title>Pages Router: server</title>
        <meta name="description" content="next/head changes its tags on navigation" />
        <meta name="theme-color" content="#222222" />
      </Head>
      <h1>Pages Router: getServerSideProps</h1>
      <p>stored: <span data-testid="stored">{stored}</span></p>
      <ThemePanel />
      <Link prefetch={false} href="/pages-router" data-testid="to-static">static</Link>
    </main>
  );
}
