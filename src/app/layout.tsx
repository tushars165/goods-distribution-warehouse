import type { Metadata, Viewport } from 'next';
import { Barlow_Semi_Condensed, IBM_Plex_Mono, Inter, Nunito, Plus_Jakarta_Sans } from 'next/font/google';
import StoreHydrator from '@/components/StoreHydrator';
import Toast from '@/components/Toast';
import Tooltip from '@/components/Tooltip';
import './globals.css';

const barlow = Barlow_Semi_Condensed({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-barlow' });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
const nunito = Nunito({ subsets: ['latin'], weight: ['600', '700', '800', '900'], variable: '--font-nunito' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'], variable: '--font-jakarta' });
const plex = IBM_Plex_Mono({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-plex-mono' });

export const metadata: Metadata = {
  title: { default: 'PickFlow – Warehouse picking', template: '%s · PickFlow' },
  description: 'Warehouse order picking, ERP integration and productivity for food distribution.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6fa' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1120' },
  ],
};

/** Applies the saved theme before first paint so there's no flash. */
const themeScript = `try{var t=localStorage.getItem('pf-theme');if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${barlow.variable} ${inter.variable} ${plex.variable} ${nunito.variable} ${jakarta.variable}`} data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <StoreHydrator />
        {children}
        <Toast />
        <Tooltip />
      </body>
    </html>
  );
}
