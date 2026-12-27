import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { getSiteConfig } from '@/lib/constants';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export function generateMetadata(): Metadata {
  const site = getSiteConfig();
  let metadataBase: URL;
  try {
    metadataBase = new URL(site.siteUrl);
  } catch {
    metadataBase = new URL('https://shtegu.app');
  }

  return {
    metadataBase,
    title: `${site.siteName} — X & BTC Intelligence Lookup`,
    description: 'Minimalist X account history, wallet bundler, and BTC mempool risk intelligence lookup.',
    openGraph: {
      title: `${site.siteName} — X & BTC Intelligence Lookup`,
      description: 'Minimalist X account history, wallet bundler, and BTC mempool risk intelligence lookup.',
      url: site.siteUrl,
      siteName: site.siteName,
      type: 'website',
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#09090B] text-zinc-100 font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
