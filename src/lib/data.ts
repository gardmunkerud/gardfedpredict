// Typed access to the JSON files produced by scripts/build-data.mjs and scripts/fetch-market.mjs.
import meetingsJson from '@/data/meetings.json';
import summaryJson from '@/data/summary.json';
import marketJson from '@/data/market.json';
import sepJson from '@/data/sep.json';
import talksJson from '@/data/talks.json';

export type Action = 'hike' | 'cut' | 'hold';

export interface MeetingIndex {
  id: string; date: string; url: string;
  lo: number | null; hi: number | null; action: Action; changeBps: number;
  vote: string | null; dissent: string | null;
  tone: number; toneSource: 'claude' | 'lexicon';
  summary: string | null; prevId: string | null; sep: boolean;
  minutes: { tone: number; toneSource: string } | null;
}

export interface MeetingDetail extends Omit<MeetingIndex, 'minutes'> {
  text: string;
  diff: [number, string][] | null;
  lexicon: { score: number; hawkish: number; dovish: number; topHawkish: string[]; topDovish: string[] };
  keyChanges: { change: string; interpretation: string }[] | null;
  marketImplications: string | null;
  signals: string[] | null;
  minutes: { url: string; words: number; tone: number; toneSource: string; summary: string | null; keyPoints: string[] | null } | null;
}

export interface Talk {
  id: string; kind: 'speech' | 'testimony'; date: string; title: string; speaker: string; role: string;
  venue: string; url: string; relevant: boolean; tone: number | null; toneSource: string; summary: string | null;
}

export interface Odds {
  asOf: string; nextMeeting: string | null; daysToNext: number;
  currentRange: [number, number]; effr: number; mid: number;
  baselineSpreads: Record<string, number>;
  implied: { horizon: string; days: number; avgRate: number; vsToday: number }[];
  meetingsInWindow: number; perMeetingBps: number;
  toneAvg3: number; toneTiltBps: number; expectedChangeBps: number;
  probabilities: { changeBps: number; p: number }[];
}

export interface Summary {
  built: string;
  counts: Record<string, number>;
  upcoming: { date: string; sep?: boolean; scheduled?: boolean }[];
  odds: Odds | null;
}

export interface WeeklyPoint { date: string; effr?: number; lo?: number; hi?: number; sofr?: number; t1m?: number; t3m?: number; t6m?: number; t1y?: number; t2y?: number; t10y?: number }
export interface MacroPoint { month: string; cpiYoy: number | null; coreCpiYoy: number | null; unemployment: number | null }
export interface Market { updated: string; sources: Record<string, string>; latest: WeeklyPoint; weekly: WeeklyPoint[]; macro: MacroPoint[] }
export interface Sep { date: string; url: string; years: string[]; median: Partial<Record<'gdp' | 'unemployment' | 'pce' | 'corePce' | 'fedFunds', (number | null)[]>> }

export const meetings = meetingsJson as unknown as MeetingIndex[];
export const summary = summaryJson as unknown as Summary;
export const market = marketJson as unknown as Market;
export const seps = sepJson as unknown as Sep[];
export const talks = talksJson as unknown as Talk[];

export async function getMeeting(id: string): Promise<MeetingDetail | null> {
  if (!/^\d{8}$/.test(id)) return null;
  try {
    return (await import(`@/data/meetings/${id}.json`)).default as MeetingDetail;
  } catch {
    return null;
  }
}
