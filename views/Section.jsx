'use client';
import dynamic from 'next/dynamic';
import { Loading } from '@/components/ui';

const d = (f) => dynamic(f, { loading: () => <Loading /> });
const V = {
  course: d(() => import('./Course')),
  hiragana: d(() => import('./Kana')), katakana: d(() => import('./Kana')),
  kanji: d(() => import('./Kanji')), vocabulary: d(() => import('./Vocabulary')), grammar: d(() => import('./Grammar')),
  listening: d(() => import('./Listening')), speaking: d(() => import('./Speaking')), reading: d(() => import('./Reading')),
  writing: d(() => import('./Writing')), quiz: d(() => import('./DailyQuiz')), mock: d(() => import('./Mock')),
  revision: d(() => import('./Revision')), progress: d(() => import('./Progress')), dictionary: d(() => import('./Dictionary')),
  notes: d(() => import('./Notes')), keyboard: d(() => import('./Keyboard')), settings: d(() => import('./Settings')),
};
export default function Section({ name }) { const C = V[name]; return <C key={name} set={name} />; }
