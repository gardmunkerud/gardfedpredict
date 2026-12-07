'use client';
// Chart components (Recharts). Mark colours are validated for colour-vision deficiency on the
// dark panel surface: amber #d18614, dove/blue #2aa8e6, hawk/red #f0563f; neutral grey for "hold".
import {
  ResponsiveContainer, ComposedChart, BarChart, Bar, Line, LineChart, XAxis, YAxis, Tooltip, CartesianGrid,
  ReferenceLine, Cell, Scatter, Legend, LabelList,
} from 'recharts';

export const C = { amber: '#d18614', dove: '#2aa8e6', hawk: '#f0563f', grey: '#5d6773', grid: '#1b232d', axis: '#7d8896', text: '#d7dde5', surface: '#0e131a' };
const tick = { fill: C.axis, fontSize: 11, fontFamily: 'var(--font-geist-mono)' };
const tipStyle = { background: '#131a23', border: '1px solid #26313e', borderRadius: 6, fontSize: 12, color: C.text };
const yearTick = (d: string) => d.slice(0, 4);
const toneFill = (t: number) => (t >= 0.15 ? C.hawk : t <= -0.15 ? C.dove : C.grey);

// ---------- Tone index (per FOMC statement) ----------
export function ToneBars({ data, height = 190 }: { data: { date: string; tone: number; action: string; changeBps: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }} barCategoryGap={1}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="date" tick={tick} tickFormatter={yearTick} interval="preserveStartEnd" minTickGap={40} axisLine={{ stroke: C.grid }} tickLine={false} />
        <YAxis domain={[-1, 1]} ticks={[-1, -0.5, 0, 0.5, 1]} tick={tick} axisLine={false} tickLine={false} />
        <ReferenceLine y={0} stroke={C.axis} strokeOpacity={0.5} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={tipStyle}
          formatter={(v) => [Number(v).toFixed(2), 'Tone']}
          labelFormatter={(l, p) => { const x = p?.[0]?.payload; return x ? `${l} · ${x.action}${x.changeBps ? ` ${x.changeBps > 0 ? '+' : ''}${x.changeBps} bp` : ''}` : l; }} />
        <Bar dataKey="tone" radius={[2, 2, 2, 2]} isAnimationActive={false}>
          {data.map((d) => <Cell key={d.date} fill={toneFill(d.tone)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------- Policy rate (same time axis as the tone chart – a separate chart, never a dual axis) ----------
export function RateChart({ data, height = 170 }: { data: { date: string; hi?: number; effr?: number; t2y?: number }[]; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis dataKey="date" tick={tick} tickFormatter={yearTick} interval="preserveStartEnd" minTickGap={40} axisLine={{ stroke: C.grid }} tickLine={false} />
        <YAxis tick={tick} axisLine={false} tickLine={false} unit="%" />
        <Tooltip contentStyle={tipStyle} formatter={(v, n) => [`${Number(v).toFixed(2)}%`, n]} />
        <Legend iconType="plainline" wrapperStyle={{ fontSize: 11, color: C.axis }} />
        <Line type="stepAfter" dataKey="hi" name="Fed funds target (upper)" stroke={C.amber} strokeWidth={2} dot={false} isAnimationActive={false} />
        <Line type="monotone" dataKey="t2y" name="2-year Treasury" stroke={C.dove} strokeWidth={1.5} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}

// ---------- Next-meeting probabilities ----------
export function OddsBars({ data }: { data: { changeBps: number; p: number }[] }) {
  const rows = data.map((d) => ({ ...d, label: d.changeBps === 0 ? 'Hold' : `${d.changeBps > 0 ? '+' : ''}${d.changeBps} bp`, pct: Math.round(d.p * 100) }));
  return (
    <ResponsiveContainer width="100%" height={180}>
      <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 40, left: 0, bottom: 0 }} barCategoryGap={6}>
        <XAxis type="number" domain={[0, 100]} hide />
        <YAxis type="category" dataKey="label" tick={{ ...tick, fill: C.text }} axisLine={false} tickLine={false} width={60} />
        <Tooltip cursor={{ fill: 'rgba(255,255,255,.04)' }} contentStyle={tipStyle} formatter={(v) => [`${v}%`, 'Probability']} />
        <Bar dataKey="pct" radius={[0, 4, 4, 0]} isAnimationActive={false} background={{ fill: '#131a23' }}>
          {rows.map((d) => <Cell key={d.changeBps} fill={d.changeBps > 0 ? C.hawk : d.changeBps < 0 ? C.dove : C.grey} />)}
          <LabelList dataKey="pct" position="right" formatter={(v) => `${v}%`} style={{ fill: C.text, fontSize: 12, fontFamily: 'var(--font-geist-mono)' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

// ---------- Market-implied path vs Fed projections ----------
export function PathChart({ market, fed, today }: { market: { x: number; label: string; rate: number }[]; fed: { x: number; label: string; rate: number }[]; today: number }) {
  const all = [...market, ...fed];
  const maxX = Math.max(...all.map((p) => p.x));
  const y0 = new Date(today).getUTCFullYear(), y1 = new Date(maxX).getUTCFullYear();
  const xTicks = Array.from({ length: y1 - y0 + 1 }, (_, i) => Date.UTC(y0 + i + 1, 0, 1)).filter((t) => t <= maxX + 60 * 864e5);
  const lo = Math.floor(Math.min(...all.map((p) => p.rate)) * 2) / 2 - 0.5, hi = Math.ceil(Math.max(...all.map((p) => p.rate)) * 2) / 2 + 0.5;
  const yTicks = Array.from({ length: Math.round((hi - lo) / 0.5) + 1 }, (_, i) => lo + i * 0.5);
  return (
    <ResponsiveContainer width="100%" height={230}>
      <ComposedChart margin={{ top: 10, right: 16, left: -18, bottom: 0 }}>
        <CartesianGrid stroke={C.grid} vertical={false} />
        <XAxis type="number" dataKey="x" domain={[today, maxX + 30 * 864e5]} ticks={xTicks} tick={tick} tickFormatter={(v) => `Jan ${new Date(v).getUTCFullYear()}`} axisLine={{ stroke: C.grid }} tickLine={false} allowDuplicatedCategory={false} />
        <YAxis type="number" dataKey="rate" domain={[lo, hi]} ticks={yTicks} tick={tick} axisLine={false} tickLine={false} unit="%" tickFormatter={(v) => Number(v).toFixed(1)} />
        <Tooltip contentStyle={tipStyle} formatter={(v) => [`${Number(v).toFixed(2)}%`, 'Rate']} labelFormatter={() => ''}
          content={({ payload }) => {
            const p = payload?.[0]?.payload as { label: string; rate: number } | undefined;
            return p ? <div style={tipStyle} className="px-2 py-1"><div>{p.label}</div><div className="num">{p.rate.toFixed(2)}%</div></div> : null;
          }} />
        <Legend wrapperStyle={{ fontSize: 11, color: C.axis }} />
        <Line data={market} dataKey="rate" name="Market-implied (Treasury bills)" stroke={C.amber} strokeWidth={2} dot={{ r: 4, fill: C.amber, stroke: C.surface, strokeWidth: 2 }} isAnimationActive={false} />
        <Scatter data={fed} dataKey="rate" name="Fed median projection (SEP, year-end)" fill={C.dove} shape="diamond" isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

// ---------- Sparkline for macro tiles ----------
export function Spark({ data, k, color = C.amber, unit = '%' }: { data: object[]; k: string; color?: string; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height={44}>
      <LineChart data={data} margin={{ top: 4, right: 2, left: 2, bottom: 2 }}>
        <YAxis hide domain={['dataMin', 'dataMax']} />
        <Tooltip contentStyle={tipStyle} formatter={(v) => [`${Number(v).toFixed(2)}${unit}`, '']} labelFormatter={(_, p) => String(p?.[0]?.payload?.date ?? p?.[0]?.payload?.month ?? '')} separator="" />
        <Line type="monotone" dataKey={k} stroke={color} strokeWidth={1.5} dot={false} isAnimationActive={false} connectNulls />
      </LineChart>
    </ResponsiveContainer>
  );
}
