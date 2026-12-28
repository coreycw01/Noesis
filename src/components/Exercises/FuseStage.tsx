import type { CSSProperties, ReactNode } from 'react';
import { lanes, type Net, type PlanStep, type RunState } from '@/lib/fuse-round';

const INK = '#1d1517', LIT = '#ffcf66', OUT = '#27323a';
export type Glow = 'on' | 'out' | 'blown' | 'back';

/** The plug a step sits in: its lamp, or the fuse once it has blown. */
function Lamp({ glow }: { glow: Glow }) {
  const on = glow === 'on' || glow === 'back';
  return <svg className="noesis-fuse__lamp" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="17.5" fill="#b9a06a" stroke={INK} strokeWidth="1.6" /><circle cx="20" cy="20" r="14.5" fill="#6d5a34" stroke={INK} strokeWidth="1" />
    <circle className="noesis-fuse__glass" cx="20" cy="20" r="11.5" fill={on ? LIT : glow === 'blown' ? '#3b2b27' : '#46545c'} stroke={INK} strokeWidth="1.2" />
    {glow === 'blown' ? <><path d="M10.5 20H16.5M23.5 20H29.5" stroke="#d9d2c4" strokeWidth="1.8" strokeLinecap="round" /><path className="noesis-fuse__spark" d="M20 11l2 5.5 5.5-1.5-3.5 4.5 4.5 3.5-5.5.5.2 5.5-3.7-4-3.8 4 .6-5.5-5.5-.8 4.6-3.2-3.3-4.6 5.3 1.7z" fill="#ff8a4c" stroke={INK} strokeWidth=".9" strokeLinejoin="round" /></>
      : <path d="M13 24l3.5-8 3.5 8 3.5-8 3.5 8" fill="none" stroke={on ? '#a45a10' : '#93a1a8'} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />}
    <path d="M13 13.5q3-4 8-4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity={on ? .8 : .28} />
  </svg>;
}

/**
 * The plan as a fuse board. Each row is a step in its own socket, and the wires
 * run down the left like a real circuit drawing: a dot means joined, and lines
 * that cross without one are not. A wire is bright only while its step is lit.
 */
export function FuseWall({ steps, glow, away, backup, label, row }: {
  /** In the order they depend on each other. */
  steps: readonly PlanStep[];
  glow: (step: PlanStep) => Glow;
  /** How far along the wires each step is from the blown fuse, so the dark spreads. */
  away?: Record<string, number>;
  /** The backup, plugged in below with its own wires. */
  backup?: { state: RunState; covers: readonly string[]; needs: readonly string[]; body: ReactNode };
  label: string;
  row: (step: PlanStep, glow: Glow) => ReactNode;
}) {
  const at = new Map(steps.map((step, index) => [step.id, index])), last = steps.length;
  const nets: (Net & { lit: boolean })[] = [
    ...steps.flatMap((step, from) => { const to = [...steps.flatMap((other, index) => other.needs.includes(step.id) ? [index] : []), ...(backup?.needs.includes(step.id) ? [last] : [])]; const now = glow(step); return to.length ? [{ from, to, lit: now === 'on' || now === 'back' }] : []; }),
    ...(backup?.covers.length ? [{ from: last, to: backup.covers.flatMap((id) => at.get(id) ?? []), backup: true, lit: backup.state === 'on' }] : [])];
  const lane = lanes(nets), wide = nets.length ? Math.max(...lane) + 1 : 0;
  const wires = (index: number) => {
    const into = nets.map((net, id) => ({ net, id })).filter(({ net }) => net.to.includes(index)).sort((a, b) => lane[a.id] - lane[b.id]);
    return <span className="noesis-fuse__wires" aria-hidden="true">{nets.map((net, id) => {
      const ends = [net.from, ...net.to], top = Math.min(...ends), bottom = Math.max(...ends);
      if (index < top || index > bottom) return null;
      const tap = net.from === index ? 'calc(100% - 13px)' : net.to.includes(index) ? `${16 + into.findIndex((entry) => entry.id === id) * 8}px` : null;
      const style = { '--lane': lane[id], '--net': id } as CSSProperties;
      const across = net.from !== index && ends.some((end) => end < index) && ends.some((end) => end > index);
      return <span key={id} className="noesis-fuse__net" data-lit={net.lit || undefined} data-backup={net.backup || undefined} style={style}>
        <i data-run style={{ top: index === top ? tap ?? 0 : 0, bottom: index === bottom ? tap ? `calc(100% - ${tap})` : 0 : 0 }} />
        {tap && <i data-tap style={{ top: tap }} />}{tap && across && <i data-dot style={{ top: tap }} />}
      </span>;
    })}</span>;
  };
  return <ol className="noesis-fuse__wall" aria-label={label} style={{ '--lanes': wide } as CSSProperties}>
    {steps.map((step, index) => { const now = glow(step), into = step.needs.length + (backup?.covers.includes(step.id) ? 1 : 0); return <li key={step.id} data-glow={now} style={{ '--away': away?.[step.id] ?? 0, '--into': into } as CSSProperties}>{wires(index)}<span className="noesis-fuse__socket"><Lamp glow={now} /></span>{row(step, now)}</li>; })}
    {backup && <li data-spare data-glow={backup.state === 'on' ? 'back' : 'out'} style={{ '--into': backup.needs.length } as CSSProperties}>{wires(last)}<span className="noesis-fuse__socket"><Pedal on={backup.state === 'on'} /></span>{backup.body}</li>}
  </ol>;
}

/** The backup is a pair of pedals. They only turn when the backup really works. */
function Pedal({ on }: { on: boolean }) {
  return <svg className="noesis-fuse__lamp" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#e8b13c" stroke={INK} strokeWidth="1.6" />
    <g className="noesis-fuse__crank" data-on={on || undefined}><circle cx="20" cy="20" r="8.5" fill="none" stroke={INK} strokeWidth="2.6" strokeDasharray="3 2.4" /><path d="M20 20L30 12M20 20L10 28" stroke={INK} strokeWidth="3" strokeLinecap="round" /><path d="M26.5 9.5h7M6.5 30.5h7" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /></g><circle cx="20" cy="20" r="2.6" fill="#fff4d6" stroke={INK} strokeWidth="1.2" /></svg>;
}

const WINDOWS = [[58, 60], [86, 60], [58, 86], [86, 86], [114, 86], [114, 60], [86, 36]] as const;
/** The house the board feeds, with one window for each step of the plan. */
export function FuseHouse({ glows, spare }: { glows: readonly Glow[]; /** Someone on a bike in the yard, once there is a backup. */ spare?: RunState }) {
  const windows = Array.from({ length: Math.max(1, Math.min(7, glows.length)) }, (_, index) => WINDOWS[index]), on = spare === 'on';
  return <svg className="noesis-fuse__house" viewBox="0 0 220 124" aria-hidden="true">
    <path d="M188 13a11 11 0 1 0 11 13.5a9.5 9.5 0 1 1-11-13.5Z" fill="#f4ecd2" />
    {[[14, 20], [36, 44], [150, 14], [166, 52], [206, 60], [26, 8]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.1" fill="#f4ecd2" opacity=".8" />)}
    <path d="M0 110q40-14 82-8t138-4v26H0Z" fill="#14222b" />
    <path d="M44 52L93 14 142 52V108H44Z" fill="#7b4d3f" stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d="M38 55L93 11l55 44" fill="none" stroke="#3a2a2c" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" /><path d="M122 22v18l10 8V22Z" fill="#6a4137" stroke={INK} strokeWidth="1.6" />
    {windows.map(([x, y], index) => { const lit = glows[index] === 'on' || glows[index] === 'back'; return <g key={index} className="noesis-fuse__window"><rect x={x - 8} y={y - 8} width="16" height="16" rx="1.5" fill={lit ? LIT : OUT} stroke={INK} strokeWidth="1.8" /><path d={`M${x} ${y - 8}V${y + 8}M${x - 8} ${y}H${x + 8}`} stroke={INK} strokeWidth="1.2" />{lit && <path d={`M${x - 8} ${y + 9}h16l6 9h-28Z`} fill={LIT} opacity=".16" />}</g>; })}
    {spare && <g><path d="M142 100q8 6 22 2" fill="none" stroke={on ? '#ffcf3f' : '#7f8c92'} strokeWidth="2.2" /><g className="noesis-fuse__wheel" data-on={on || undefined}><circle cx="168" cy="102" r="9" fill="none" stroke="#dfe6e4" strokeWidth="2" /><path d="M168 93v18M159 102h18" stroke="#dfe6e4" strokeWidth=".9" /></g><circle cx="194" cy="102" r="9" fill="none" stroke="#dfe6e4" strokeWidth="2" /><path d="M168 102l9-13h12l5 13M177 89l5 13 7-13M174 86h7M189 89l-1-5h5" fill="none" stroke="#e0664e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /><circle cx="183" cy="63" r="4.6" fill="#e9b992" stroke={INK} strokeWidth="1" /><path d="M182 68q-6 8-5 16l7 6-2 11M181 72l10 11" fill="none" stroke="#5f86a8" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" /></g>}
  </svg>;
}
