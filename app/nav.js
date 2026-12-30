'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  ['/', 'Home', 'M3 11l9-8 9 8v10h-6v-6H9v6H3z'],
  ['/#create', 'Auction', 'M14 3l7 7-3 3-7-7zM10 9l5 5-9 7-3-3z'],
  ['/standalone', 'Play', 'M7 4l13 8-13 8z'],
  ['/history', 'History', 'M12 3a9 9 0 109 9h-2a7 7 0 11-7-7zm-1 4h2v5l4 2-1 2-5-3z'],
];

export default function Nav() {
  const path = usePathname();
  const [hash, setHash] = useState('');
  useEffect(() => { const f = () => setHash(window.location.hash); f(); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, [path]);
  const active = (href) => (href === '/#create' ? path.startsWith('/room') || (path === '/' && !!hash) : href === '/' ? path === '/' && !hash : path.startsWith(href));
  return (<>
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ipl-navy/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
        <Link href="/" className="font-display text-2xl font-extrabold uppercase leading-none text-white">IPL Auction <span className="text-amber-400">Arena</span></Link>
        <nav className="ml-auto hidden gap-1 md:flex">{ITEMS.map(([href, label]) => <a key={href} href={href} className={`tab-pill ${active(href) ? 'tab-on' : ''}`}>{label}</a>)}</nav>
        <a href="/rejoin" className="ml-auto text-sm font-semibold text-ipl-sky md:ml-2">Rejoin</a>
      </div>
    </header>
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/10 bg-ipl-navy/95 backdrop-blur md:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {ITEMS.map(([href, label, icon]) => (<a key={href} href={href} aria-current={active(href) ? 'page' : undefined} className={`flex flex-col items-center gap-1 py-2 text-xs font-semibold ${active(href) ? 'text-amber-400' : 'text-slate-400'}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true"><path d={icon} /></svg>{label}</a>))}
    </nav>
  </>);
}
