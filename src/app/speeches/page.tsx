import type { Metadata } from 'next';
import { talks } from '@/lib/data';
import SpeechList from './SpeechList';

export const metadata: Metadata = { title: 'Fed speeches and testimony' };

export default function Speeches() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Fed speeches and testimony</h1>
        <p className="mt-1 text-sm text-muted">Every speech by a Federal Reserve Board member and every congressional testimony since 2008, with the hawk/dove tone of those about monetary policy.</p>
      </div>
      <SpeechList talks={talks} />
    </div>
  );
}
