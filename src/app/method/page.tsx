import type { Metadata } from 'next';
import { summary, market } from '@/lib/data';
import { fmtDate } from '@/lib/format';
import { Card } from '@/components/ui';

export const metadata: Metadata = { title: 'Method and data' };

export default function Method() {
  const o = summary.odds!;
  const c = summary.counts;
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Method and data</h1>
      <p className="text-muted">FedPredict turns what the Federal Reserve says into numbers investors can track. Everything is built from free, official sources and the method is documented here so you can judge it yourself.</p>

      <Card title="1 · Data">
        <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed">
          <li><b>{c.meetings} FOMC statements</b> and <b>{c.minutes} sets of minutes</b> since 2008, <b>{c.sep} Summaries of Economic Projections</b> (the &quot;dot plot&quot; medians), <b>{c.speeches} speeches</b> by Board members and <b>{c.testimony} congressional testimonies</b> – all from federalreserve.gov.</li>
          <li>Rates: effective fed funds rate, target range and SOFR from the {market.sources.rates.replace(/ \(.*\)/, '')}; Treasury bill and bond yields from the {market.sources.yields.split(',')[0]}.</li>
          <li>Inflation and unemployment: {market.sources.macro.split(' (')[0]}.</li>
          <li>Data last updated {fmtDate(market.updated)}. The site is refreshed manually after each Fed release.</li>
        </ul>
      </Card>

      <Card title="2 · Tone score (hawkish vs dovish)">
        <div className="space-y-3 text-sm leading-relaxed">
          <p>Each document gets a score from <b>−1 (very dovish)</b> to <b>+1 (very hawkish)</b>. Hawkish means leaning towards tighter policy – higher rates, a smaller balance sheet, worry about inflation. Dovish means leaning towards easier policy – lower rates, asset purchases, worry about growth and jobs.</p>
          <p><b>Claude analysis.</b> Where available, the score, summary and key changes come from Claude (Anthropic), which reads the full document and the previous statement and judges the tone in the context of its time. Each document is analysed once when it is published; results are stored, not generated on the fly.</p>
          <p><b>Word list.</b> Every document also gets a transparent phrase-count score: hawkish phrases (e.g. &quot;inflation remains elevated&quot;, &quot;additional policy firming&quot;) minus dovish phrases (e.g. &quot;downside risks&quot;, &quot;accommodative&quot;), divided by the total plus four so that short texts with few hits stay close to zero. It is used where no Claude analysis exists yet and is shown on every meeting page.</p>
          <p className="text-muted">Currently {c.claudeAnalysed} of {c.meetings} statements have a Claude analysis.</p>
        </div>
      </Card>

      <Card title="3 · Next-meeting probabilities">
        <div className="space-y-3 text-sm leading-relaxed">
          <p>The CME FedWatch probabilities are not free to republish, so FedPredict uses its own transparent model built on Treasury bills, which trade very close to the expected path of the policy rate.</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li><b>Implied average rate.</b> A 3-month bill yield, minus its typical spread to the effective fed funds rate (median of the past three years: <span className="num">{o.baselineSpreads.t3m > 0 ? '+' : ''}{(o.baselineSpreads.t3m * 100).toFixed(0)} bp</span>), estimates the average policy rate markets expect over the next three months: <span className="num">{o.implied[0].avgRate.toFixed(2)}%</span> versus <span className="num">{o.effr.toFixed(2)}%</span> today.</li>
            <li><b>Per-meeting move.</b> Assuming the same move at each of the <span className="num">{o.meetingsInWindow}</span> meetings in the window, and that a move made <i>d</i> days from now lifts the 3-month average by (91 − <i>d</i>)/91 of its size, gives <span className="num">{o.perMeetingBps > 0 ? '+' : ''}{o.perMeetingBps} bp</span> per meeting.</li>
            <li><b>Tone nudge.</b> The average tone of the last three statements (<span className="num">{o.toneAvg3.toFixed(2)}</span>) times 6 bp is added: <span className="num">{o.toneTiltBps > 0 ? '+' : ''}{o.toneTiltBps} bp</span>. Expected move: <span className="num">{o.expectedChangeBps > 0 ? '+' : ''}{o.expectedChangeBps} bp</span>.</li>
            <li><b>Probabilities.</b> The Fed moves in 25 bp steps, so the expected move is split between the two nearest steps. For example, +{o.expectedChangeBps} bp means {Math.round((1 - (o.expectedChangeBps % 25) / 25) * 100)}% for the step below and {Math.round(((o.expectedChangeBps % 25) / 25) * 100)}% for the step above.</li>
          </ol>
          <p className="text-muted">Limitations: bill yields also move with Treasury supply, money-market demand and term premia; the model assumes moves are evenly spread across meetings and only considers two outcomes at a time. Treat the numbers as a guide, not a forecast you can trade on.</p>
        </div>
      </Card>

      <Card title="4 · Disclaimer">
        <p className="text-sm leading-relaxed text-muted">FedPredict is an independent analysis site and is not affiliated with the Federal Reserve. Nothing on this site is investment advice. Model output can be wrong; always check the original documents, which are linked from every page.</p>
      </Card>
    </div>
  );
}
