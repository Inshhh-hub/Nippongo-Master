import Link from 'next/link';
export default function NotFound() {
  return (<div className="py-16 text-center"><p className="font-hand text-7xl">迷</p><h1 className="h1 mt-4">This page doesn’t exist</h1><p className="mt-2 text-soft">迷 (mayou) means “to get lost”.</p><Link className="btn mt-6" href="/">Go to Home</Link></div>);
}
