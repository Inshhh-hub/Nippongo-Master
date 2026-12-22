import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Section from '@/views/Section';
import { NAV } from '@/lib/nav';

const all = Object.fromEntries(NAV.map((n) => [n.id, n.label]));
export const dynamicParams = false;
export function generateStaticParams() { return Object.keys(all).filter((id) => id !== 'home').map((section) => ({ section })); }
export async function generateMetadata({ params }) { const { section } = await params; return { title: all[section] }; }

export default async function Page({ params }) {
  const { section } = await params;
  if (!all[section]) notFound();
  return <Suspense fallback={<p className="py-10 text-soft">Loading…</p>}><Section name={section} /></Suspense>;
}
