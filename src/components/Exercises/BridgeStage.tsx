import { useState, type ReactNode } from 'react';
import type { Call } from '@/lib/bridge-round';

const INK = '#1d1517';

/** A handcart with one parcel on it. The parcel is the case. */
const Cart = () => <svg className="noesis-span__cart" viewBox="0 0 56 40" aria-hidden="true">
  <path d="M4 14 14 22H44" fill="none" stroke={INK} strokeWidth="3.4" strokeLinecap="round" /><path d="M4 14 14 22H44" fill="none" stroke="#8a5a33" strokeWidth="1.6" strokeLinecap="round" />
  <rect x="21" y="5" width="20" height="16" rx="1.5" fill="#e9b949" stroke={INK} strokeWidth="1.6" /><path d="M31 5v16M21 12h20" stroke="#b3402f" strokeWidth="2.2" /><path d="M31 5q-5-6-7-2t7 2q5-6 7-2t-7 2" fill="none" stroke="#b3402f" strokeWidth="1.8" />
  <path d="M15 21H49L46 28H18Z" fill="#b9793f" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
  <g className="noesis-span__wheel"><circle cx="32" cy="31" r="7.4" fill="#f3e6c9" stroke={INK} strokeWidth="1.8" /><path d="M32 24v14M25 31h14M27 26l10 10M37 26 27 36" stroke={INK} strokeWidth="1.1" /><circle cx="32" cy="31" r="1.8" fill={INK} /></g>
</svg>;
/** The prop is the condition: without it, nothing says the plank would stay up. */
const Prop = () => <svg className="noesis-span__prop" viewBox="0 0 120 62" aria-hidden="true">
  <path d="M4 62Q6 46 24 43L60 47 97 43Q114 46 116 62Z" fill="#8d9a86" stroke={INK} strokeWidth="1.8" /><path d="M30 53h18M66 55h24" stroke={INK} strokeWidth="1.2" opacity=".45" />
  {['M42 0 24 46M78 0 96 46', 'M34 24H86', 'M30 3H90'].map((d, index) => <g key={d}><path d={d} stroke={INK} strokeWidth={index === 2 ? 8 : 7.4} strokeLinecap="round" /><path d={d} stroke={index === 2 ? '#e2ab63' : '#c98a4a'} strokeWidth={index === 2 ? 5 : 4.4} strokeLinecap="round" /></g>)}
</svg>;

export interface PlankView {
  id: string; text: string; there?: string; here?: string;
  state: 'laid' | 'waiting' | Call;
  /** Said under the plank: the condition, or what is different. */
  note?: string; tag?: string;
  /** Being tested now. The rest wait behind it on a phone. */
  at?: boolean;
  /** The call was just made, so the cart sets off. */
  acting?: boolean;
  controls?: ReactNode; face?: ReactNode;
}
export const SAID: Record<PlankView['state'], string> = { laid: 'Not tested yet', waiting: 'A case is waiting', holds: 'Held so far', if: 'Holds if', breaks: 'Broke here', unsure: 'Can’t tell yet' };

/** All of the words are always there to read. On a phone a long one opens. */
function Sign({ label, text }: { label: string; text: string }) {
  const [open, setOpen] = useState(false), words = text.trim();
  return <div className="noesis-span__sign" data-blank={!words || undefined} data-open={open || undefined}><small>{label}</small><p>{words || '?'}</p>{words.length > 110 && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show less' : 'Read it all'}</button>}</div>;
}

/**
 * A gorge seen from the side. Every plank spans it alone, so when one gives
 * way the others are still there to walk on.
 */
export function Ravine({ familiar, mine, planks = [], one, children }: {
  familiar: string; mine: string; planks?: PlankView[];
  /** On a small screen, show only the plank being tested. */
  one?: boolean;
  children?: ReactNode;
}) {
  return <div className="noesis-span__ravine" data-one={(one && planks.length > 1) || undefined}>
    <div className="noesis-span__signs">
      <Sign label="I understand" text={familiar} /><Sign label="I’m stuck on" text={mine} />
    </div>
    <div className="noesis-span__gorge">
      {planks.length ? <ul>{planks.map((plank) => <li key={plank.id} className="noesis-span__plank" data-state={plank.state} data-at={plank.at || undefined} data-acting={plank.acting || undefined}>
        {plank.there && plank.here && <p className="noesis-span__ends"><span>{plank.there}</span><span className="sr-only"> is like </span><span>{plank.here}</span></p>}
        <div className="noesis-span__beam">{!['laid'].includes(plank.state) && <Cart />}<div className="noesis-span__wood">{plank.face ?? <p>{plank.text}</p>}</div>{plank.state === 'if' && <Prop />}</div>
        <p className="noesis-span__tag"><b>{plank.state === 'if' && !plank.note ? 'Holds on a condition' : SAID[plank.state]}{plank.note && plank.state !== 'holds' ? ': ' : ''}</b>{plank.state !== 'holds' && plank.note}{plank.tag && <small>{plank.tag}</small>}</p>
        {plank.controls}
      </li>)}</ul> : <p className="noesis-span__none">Nothing across yet</p>}
      {children}
      <svg className="noesis-span__river" viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true"><path d="M0 8Q12 2 25 8T50 8T75 8T100 8T125 8T150 8T175 8T200 8T225 8T250 8T275 8T300 8T325 8T350 8T375 8T400 8V40H0Z" fill="#3f8a8c" /><path d="M-50 18Q-37 13-25 18T0 18T25 18T50 18T75 18T100 18T125 18T150 18T175 18T200 18T225 18T250 18T275 18T300 18T325 18T350 18T375 18T400 18T425 18T450 18" fill="none" stroke="#d6efe4" strokeWidth="1.6" opacity=".75" strokeDasharray="22 14" /></svg>
    </div>
  </div>;
}
