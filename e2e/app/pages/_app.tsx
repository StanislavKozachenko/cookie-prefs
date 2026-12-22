import type { NextPage } from 'next';
import type { AppProps } from 'next/app';
import { ThemeProvider } from 'cookie-prefs/theme';
import { ThemeColor } from 'cookie-prefs/theme/color';

// cookie-prefs/theme in the Pages Router: the provider in `_app`, and a theme forced per page through a static
// property, as in the next-themes README. The routes of `app/` have layouts of their own and never render this.
type Props = AppProps & { Component: NextPage & { theme?: string } };

export default function App({ Component, pageProps }: Props) {
  return (
    <ThemeProvider attribute="class" forcedTheme={Component.theme}>
      <ThemeColor colors={{ light: '#ffffff', dark: '#0a0a0a' }} />
      <Component {...pageProps} />
    </ThemeProvider>
  );
}
