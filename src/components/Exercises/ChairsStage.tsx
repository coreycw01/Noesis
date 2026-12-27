import type { CSSProperties } from 'react';

const INK = '#1d1517';
/** The Thinking Room's own wingback, in inches: about 32 wide and 45 tall, facing right. */
function Wingback({ fill, dark, lite }: { fill: string; dark: string; lite: string }) {
  const line = { stroke: INK, strokeWidth: .34, strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
  const seam = { fill: 'none', stroke: INK, strokeWidth: .16, opacity: .45 };
  const shine = { fill: 'none', stroke: '#fff', strokeWidth: .28, opacity: .3, strokeLinecap: 'round' } as const;
  // The drawing is written with heights above the floor, so it is turned over once here.
  return <g transform="scale(1 -1)">
    <path d="M2.2 12.6L5.2 12.6Q3.6 6 2.6 0L.2 0Q1.2 6 2.2 12.6Z" fill="#6B4A2E" {...line} />
    <path d="M25.4 12.6L30.6 12.6C31.6 10 30.8 7.4 29.2 5.4C28.2 4 28 2.6 28.6 1.4Q31 1.2 31 0L26.2 0Q26.4 1.4 26.9 2.4C27.3 4.2 26.4 7 25.6 9Q25 11 25.4 12.6Z" fill="#6B4A2E" {...line} />
    <path d="M2 14.5L.4 40Q0 44.6 3.6 44.6Q6.4 44.4 6.6 41.5L6.6 15Z" fill={dark} {...line} />
    <path d="M1 15.6L30.4 15.6Q31.2 15.6 31.2 14.4L31 13.2Q31 12.4 30.2 12.4L1.6 12.4Z" fill={dark} {...line} />
    {Array.from({ length: 20 }, (_, index) => <circle key={index} cx={2.6 + index * 1.4} cy={13.6} r=".28" fill="#C9A043" />)}
    <path d="M24 15.6L30.2 15.6Q32 15.6 32 17.6Q32 19.6 30.2 19.6L24 19.6Z" fill={lite} {...line} />
    <path d="M5 43.2C10.5 43.8 16 42.4 16 36.2C16 31.4 12.4 29.6 12.8 25.4L6.6 25.4L6.6 42Z" fill={fill} {...line} />
    <path d="M7.2 41.6C11 42 14.4 40.6 14.4 36.2C14.4 32.2 11.2 30 11.2 26.4" {...seam} />
    <path d="M6.6 25.4L26 25.4Q29.8 25.4 29.8 22.8Q29.8 20.4 27.6 20.6L28.2 15.6L6.6 15.6Z" fill={fill} {...line} />
    <path d="M8 24.3L25.8 24.3" {...shine} /><path d="M6.6 22.4L26.8 22.4" {...seam} />
    <circle cx="27.6" cy="22.9" r="1.15" fill={lite} {...line} /><circle cx="27.6" cy="22.9" r=".4" fill={INK} opacity=".6" />
    {[0, 1, 2, 3].map((index) => <circle key={index} cx="28.1" cy={16.6 + index * 1.1} r=".28" fill="#C9A043" />)}
  </g>;
}

/**
 * Two armchairs under one lamp. The light is on whoever is being listened to,
 * and the other chair keeps its back to you until they have been heard. What
 * hangs between them is the round so far: a dashed guess, then one line for
 * each thing they said, marked where the guess missed it.
 */
export function ChairsStage({ light, turned, guessed, said = [] }: { light: 'mine' | 'theirs' | 'both'; turned: boolean; guessed?: boolean; said?: readonly boolean[] }) {
  const lines = said.slice(0, 4), beam = <><path d="M-6 0H6L22 51H-22Z" fill="#ffe3a3" opacity=".2" /><ellipse cx="0" cy="51" rx="21" ry="3.2" fill="#ffe3a3" opacity=".34" /></>;
  return <svg className="noesis-chairs__stage" viewBox="0 0 120 56" aria-hidden="true">
    <ellipse cx="60" cy="51" rx="56" ry="4.4" fill="#7c4a3a" stroke={INK} strokeWidth=".4" /><ellipse cx="60" cy="51" rx="50" ry="3.4" fill="none" stroke="#d9b36a" strokeWidth=".4" />
    <g className="noesis-chairs__light" style={{ '--at': light === 'theirs' ? '93px' : '27px' } as CSSProperties}>{beam}</g>
    {light === 'both' && <g transform="translate(93 0)">{beam}</g>}
    <g transform="translate(11 51)"><Wingback fill="#B6553A" dark="#7e3d2c" lite="#cf7d61" /></g>
    <g transform="translate(93 51)"><g className="noesis-chairs__turn" data-turned={turned || undefined}><g transform="translate(-16 0)"><Wingback fill="#3F6A9C" dark="#2f4f74" lite="#6f93ba" /></g></g></g>
    {guessed && <g className="noesis-chairs__bubble"><path d="M35 4H55Q57 4 57 6V11.5Q57 13.5 55 13.5H39L34.5 16.5L35.5 13.5Q33 13.5 33 11.5V6Q33 4 35 4Z" fill="#dfe6ee" stroke={INK} strokeWidth=".5" strokeDasharray="1.5 1" /><path d="M36.5 7.2H52M36.5 10.3H47" stroke="#7b8794" strokeWidth="1" strokeLinecap="round" /></g>}
    {lines.length > 0 && <g className="noesis-chairs__bubble"><path d={`M64 9H85Q87 9 87 11V${14 + lines.length * 3}Q87 ${16 + lines.length * 3} 85 ${16 + lines.length * 3}H84.5L85.5 ${19 + lines.length * 3}L80 ${16 + lines.length * 3}H64Q62 ${16 + lines.length * 3} 62 ${14 + lines.length * 3}V11Q62 9 64 9Z`} fill="#c5d8ee" stroke={INK} strokeWidth=".5" />
      {lines.map((missed, index) => <path key={index} d={`M65.5 ${13.6 + index * 3.1}H${index % 2 ? 79 : 83.5}`} stroke={missed ? '#d9912f' : '#3F6A9C'} strokeWidth={missed ? 1.7 : 1} strokeLinecap="round" />)}</g>}
  </svg>;
}
