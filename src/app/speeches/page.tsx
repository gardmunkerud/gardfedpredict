import type { Metadata } from 'next';
import { talks } from '@/lib/data';
import SpeechList from './SpeechList';

export const metadata: Metadata = { title: 'Fed speeches and testimony' };

export default function Speeches() {
  return (
    <div className="space-y-8">
      <div>
        <h1>Fed speeches and testimony</h1>
        <p className="hero-sub mt-3 max-w-[760px]">Every speech by a Federal Reserve Board member and every congressional testimony since 2008, with the hawk/dove tone of those about monetary policy.</p>
      </div>
      <SpeechList talks={talks} />
    </div>
  );
}
