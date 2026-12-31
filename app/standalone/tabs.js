'use client';
import { useState } from 'react';
import { chip } from './picker';

// Phones: one panel at a time. Large screens: side by side.
export default function Tabs({ labels, left, right }) {
  const [tab, setTab] = useState(0);
  return (<div>
    <div className="mb-2 flex gap-2 lg:hidden">{labels.map((t, i) => <button key={i} className={`${chip(tab === i)} flex-1`} aria-pressed={tab === i} onClick={() => setTab(i)}>{t}</button>)}</div>
    <div className="lg:grid lg:grid-cols-2 lg:gap-3">
      <div className={`card ${tab === 0 ? '' : 'hidden lg:block'}`}>{left}</div>
      <div className={`card ${tab === 1 ? '' : 'hidden lg:block'}`}>{right}</div>
    </div>
  </div>);
}
