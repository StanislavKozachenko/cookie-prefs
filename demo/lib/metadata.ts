import type { Metadata } from 'next';

/** Where the demo is deployed: the base of canonical links, the sitemap and the preview image URL. */
export const SITE_URL = 'https://cookie-prefs.vercel.app';

/** The link preview image, `public/social-preview.png` (the repository's social preview). */
const IMAGE = {
  url: '/social-preview.png',
  width: 1280,
  height: 640,
  alt: 'cookie-prefs: typed user preferences the server knows before the first render',
};

/** The demo's pages, as listed in the sitemap. */
export const SITE_PATHS = ['/', '/compare', '/local-storage'] as const;

/**
 * Metadata of one page. `path` is its canonical path, so `?embed=1` (the page as the compare
 * view frames it) is not indexed as a page of its own.
 */
export const siteMetadata = (title: string, description: string, path: (typeof SITE_PATHS)[number]): Metadata => ({
  metadataBase: new URL(SITE_URL),
  title,
  description,
  alternates: { canonical: path },
  openGraph: { type: 'website', siteName: 'cookie-prefs', title, description, url: path, images: [IMAGE] },
  twitter: { card: 'summary_large_image', title, description, images: [IMAGE] },
  robots: { index: true, follow: true },
});
