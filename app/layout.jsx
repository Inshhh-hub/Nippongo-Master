import '@fontsource/zen-kaku-gothic-new/400.css';
import '@fontsource/zen-kaku-gothic-new/700.css';
import '@fontsource/klee-one/400.css';
import './globals.css';
import Shell from '@/components/Shell';

export const metadata = {
  title: { default: 'NIPPONGO MASTER', template: '%s · NIPPONGO MASTER' },
  description: 'Learn Japanese from your first character to JLPT mastery: kana, kanji, vocabulary, grammar, listening, speaking, reading, writing and mock exams.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#fbf8f4' };

const themeScript = `try{var s=JSON.parse(localStorage.getItem('nippongo-master:v1')||'null'),t=s&&s.db&&s.db.settings&&s.db.settings.theme&&s.db.settings.theme.v;if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
