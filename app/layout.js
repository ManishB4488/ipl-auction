import './globals.css';
import { Barlow_Condensed, Inter } from 'next/font/google';
import Nav from './nav';
import { PwaRegister } from './install';
const body = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' });
const display = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-display', display: 'swap' });
export const metadata = {
  title: 'IPL 2026 Friends Auction', description: 'Real-time multiplayer IPL auction',
  appleWebApp: { capable: true, title: 'IPL Auction', statusBarStyle: 'black' },
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#070D19' };
export default function RootLayout({ children }) {
  return (<html lang="en" className={`${display.variable} ${body.variable}`}><body>
    <PwaRegister />
    <Nav />
    <main className="mx-auto max-w-6xl p-4 pb-24 md:pb-8">{children}</main></body></html>);
}
