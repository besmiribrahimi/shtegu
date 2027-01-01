import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AmbientBackgroundParticles } from '@/components/AmbientBackgroundParticles';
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
    title: `${site.siteName} — X & On-Chain Intelligence`,
    description:
      'On-chain bundler wallet, rugged token CA, X handle history, and BTC mempool risk intelligence.',
    openGraph: {
      title: `${site.siteName} — X & On-Chain Intelligence`,
      description:
        'On-chain bundler wallet, rugged token CA, X handle history, and BTC mempool risk intelligence.',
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
      <body className="min-h-screen ambient-bg text-zinc-100 font-sans antialiased">
        <AmbientBackgroundParticles />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}
