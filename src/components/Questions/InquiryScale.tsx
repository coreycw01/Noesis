"use client";

import type { InquiryEvidence } from '@/lib/types';
import { cn } from '@/lib/utils';

export const EVIDENCE_WEIGHT: Record<InquiryEvidence['strength'], number> = { weak: 1, moderate: 2, strong: 3 };
export const letter = (index: number) => String.fromCharCode(65 + index);

/** Net weight on an answer: support presses down, challenges lift, context weighs nothing. */
export function answerWeight(evidence: InquiryEvidence[], candidateId: string) {
  return evidence.filter((item) => item.candidateId === candidateId)
    .reduce((sum, item) => sum + (item.direction === 'challenges' ? -1 : item.direction === 'contextualizes' ? 0 : 1) * EVIDENCE_WEIGHT[item.strength], 0);
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const SUP = 'hsl(var(--kind-practice))';
const CTX = 'hsl(var(--muted-foreground))';
const CHAL = 'hsl(var(--kind-position))';
const ARM = 'hsl(var(--kind-inquiry))';

function PanContents({ x, panY, evidence, candidateId, perRow = 4 }: { x: number; panY: number; evidence: InquiryEvidence[]; candidateId: string; perRow?: number }) {
  const weights = evidence.filter((item) => item.candidateId === candidateId && item.direction !== 'challenges');
  const balloons = evidence.filter((item) => item.candidateId === candidateId && item.direction === 'challenges');
  return (
    <>
      {weights.map((item, index) => (
        <circle key={item.id} className="noesis-scale__weight" cx={x - 24 + (index % perRow) * 16} cy={panY + 8 - Math.floor(index / perRow) * 9} r={3 + EVIDENCE_WEIGHT[item.strength] * 1.5} fill={item.direction === 'contextualizes' ? CTX : SUP} opacity={item.direction === 'contextualizes' ? 0.55 : 1} />
      ))}
      {balloons.map((item, index) => (
        <g key={item.id} className="noesis-scale__weight">
          <path d={`M${x - 14 + index * 14} ${panY} Q${x - 8 + index * 18} ${panY - 18} ${x - 18 + index * 22} ${panY - 30}`} stroke={CHAL} fill="none" />
          <ellipse cx={x - 18 + index * 22} cy={panY - 38 - index * 4} rx={5 + EVIDENCE_WEIGHT[item.strength] * 1.4} ry={7 + EVIDENCE_WEIGHT[item.strength] * 1.8} fill={CHAL} />
        </g>
      ))}
    </>
  );
}

/**
 * The evidence scale, in three tiers as approved in the prototype:
 *   2 answers  → a balance beam that tips toward the heavier side
 *   3–4        → one hanging spring scale per answer, side by side
 *   5 or more  → a meter per answer
 * Below two answers, an empty beam with what to do.
 *
 * `compact` is the same drawing at card size: no legend, each spring captioned
 * by its letter and net weight only (the answer is in its tooltip), and a lean
 * line that names the leading answer. Cards and the record page so share one
 * scale, so a card with three answers shows three springs, as its page does.
 */
export function InquiryScale({ answers, evidence, compact = false }: { answers: Array<{ id: string; statement: string }>; evidence: InquiryEvidence[]; compact?: boolean }) {
  const n = answers.length;
  const weights = answers.map((answer) => answerWeight(evidence, answer.id));
  if (n < 2 && compact) return <p className="noesis-card-scale__empty">Add {n ? 'a second answer' : 'two possible answers'} to weigh them.</p>;
  if (n < 2) {
    return (
      <div className="noesis-section-empty" style={{ textAlign: 'center' }}>
        <svg viewBox="0 0 300 90" width="100%" aria-hidden="true" style={{ opacity: .5, maxWidth: 320, margin: '0 auto' }}>
          <path d="M140 86 L150 30 L160 86Z" fill="hsl(var(--muted))" />
          <line x1="40" y1="30" x2="260" y2="30" stroke="hsl(var(--border))" strokeWidth="4" strokeDasharray="6 6" strokeLinecap="round" />
        </svg>
        <span>Add {n ? 'a second' : 'two'} possible answer{n ? '' : 's'} and the scale will tip toward the better supported one.</span>
      </div>
    );
  }
  let drawing: React.ReactNode;
  if (n === 2) {
    /* The beam is drawn level and then rotated about the pivot, so adding a
       piece of evidence makes it *swing* to its new angle and settle rather
       than being redrawn tipped. Each pan is counter-rotated by the same angle
       about its own hook, because a pan hangs: it does not tilt with the arm.
       Drawing the tipped geometry directly, as this did before, gives no two
       states to move between. */
    const d = clamp(weights[0] - weights[1], -6, 6);
    /* Negative: SVG's y runs downward, so a positive rotation lifts the left
       end. The heavier side has to go DOWN, which is the whole point of a
       balance. (The original drew the tipped geometry directly and had the
       sign right; rotating a level beam inverts it.) */
    const deg = -d * 4;
    const L = 130;
    const pan = (x: number, index: number) => (
      <g key={index} className="noesis-scale__hang"
        style={{ transform: `rotate(${-deg}deg)`, transformOrigin: `${x}px 70px` }}>
        <line x1={x} y1={70} x2={x - 34} y2={120} stroke={ARM} />
        <line x1={x} y1={70} x2={x + 34} y2={120} stroke={ARM} />
        <path d={`M${x - 42} 120 Q${x} 146 ${x + 42} 120Z`} fill="hsl(var(--kind-inquiry) / .15)" stroke={ARM} />
        <PanContents x={x} panY={120} evidence={evidence} candidateId={answers[index].id} />
      </g>
    );
    drawing = (
      <svg viewBox={compact ? '0 20 400 180' : '0 -10 400 220'} width="100%" role="img" aria-label={`Evidence scale: A net ${weights[0]}, B net ${weights[1]}`}>
        <path d="M178 205 L200 76 L222 205Z" fill="hsl(var(--muted))" stroke="hsl(var(--border))" />
        <g className="noesis-scale__arm" style={{ transform: `rotate(${deg}deg)`, transformOrigin: '200px 70px' }}>
          <line x1={200 - L} y1={70} x2={200 + L} y2={70} stroke={ARM} strokeWidth="5" strokeLinecap="round" />
          {pan(200 - L, 0)}{pan(200 + L, 1)}
        </g>
        <circle cx="200" cy="70" r="7" fill={ARM} />
        {/* The readings stay level under their own side; they are not hanging
            from anything, and a number that tilts is a number you have to
            tilt your head to read. */}
        {answers.map((answer, index) => (
          <text key={answer.id} x={index === 0 ? 200 - L : 200 + L} y={186} textAnchor="middle"
            fill="hsl(var(--foreground))" fontSize={compact ? 18 : 13}>
            {letter(index)}  net {weights[index] > 0 ? '+' : ''}{weights[index]}
          </text>
        ))}
      </svg>
    );
  } else if (n <= 4) {
    drawing = (
      <div className="noesis-springs" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }} role="group" aria-label="One hanging scale per answer">
        {answers.map((answer, index) => {
          const x = 75; const panY = 100 + clamp(weights[index], -5, 5) * 14; const top = 34; const bot = panY - 14; const seg = 8;
          let zig = `M${x} 18 L${x} ${top}`;
          for (let k = 0; k < seg; k++) { const y = top + ((bot - top) * (k + 1)) / seg; zig += ` L${x + (k % 2 ? -9 : 9)} ${y - (bot - top) / seg / 2}`; }
          zig += ` L${x} ${bot}`;
          return (
            <div key={answer.id} className="noesis-spring" title={compact ? `${letter(index)}: ${answer.statement}` : undefined}>
              <svg viewBox="0 0 150 215" width="100%" role="img" aria-label={`Answer ${letter(index)}: net ${weights[index]}`}>
                <line x1="20" y1="18" x2="130" y2="18" stroke={ARM} strokeWidth="5" strokeLinecap="round" />
                <path d={zig} fill="none" stroke={ARM} strokeWidth="1.6" />
                <line x1={x} y1={bot} x2={x - 32} y2={panY} stroke={ARM} />
                <line x1={x} y1={bot} x2={x + 32} y2={panY} stroke={ARM} />
                <path d={`M${x - 40} ${panY} Q${x} ${panY + 28} ${x + 40} ${panY}Z`} fill="hsl(var(--kind-inquiry) / .15)" stroke={ARM} />
                <PanContents x={x} panY={panY} evidence={evidence} candidateId={answer.id} />
              </svg>
              <div className="noesis-spring__cap">
                <span className="noesis-letter">{letter(index)}</span>
                {!compact && <span className="noesis-spring__name">{answer.statement}</span>}
                <span className="noesis-eyebrow noesis-eyebrow--sm">net {weights[index] > 0 ? '+' : ''}{weights[index]}</span>
              </div>
            </div>
          );
        })}
      </div>
    );
  } else {
    const max = Math.max(1, ...weights.map(Math.abs));
    drawing = (
      <div className="noesis-meter" role="group" aria-label="Answers as a meter">
        {!compact && <span className="noesis-eyebrow noesis-eyebrow--sm">Five or more answers: shown as a meter</span>}
        {answers.map((answer, index) => (
          <div key={answer.id} className="noesis-row">
            <span className="noesis-letter">{letter(index)}</span>
            <span className="noesis-row__text">{answer.statement}</span>
            <span className="noesis-meter__bar" aria-hidden="true"><i style={{ width: `${Math.max(4, 50 + (weights[index] / max) * 50)}%` }} /></span>
            <span className="noesis-eyebrow noesis-eyebrow--sm">{weights[index] > 0 ? '+' : ''}{weights[index]}</span>
          </div>
        ))}
      </div>
    );
  }
  const lead = weights.indexOf(Math.max(...weights));
  const margin = Math.max(...weights) - Math.max(...weights.filter((_, index) => index !== lead));
  if (compact) {
    return (
      <div className={cn('noesis-scale--card grid gap-1', `noesis-scale--${n === 2 ? 'beam' : n <= 4 ? 'springs' : 'meter'}`)}>
        {drawing}
        <p className="noesis-card-scale__line">{margin >= 2 ? <>Leaning <b>{letter(lead)}</b> by {margin}: <span className="italic">{answers[lead].statement}</span></> : 'No clear lean yet.'}</p>
      </div>
    );
  }
  return (
    <div className="grid gap-1">
      {drawing}
      <p className="noesis-lean">{margin >= 2 ? <>Leaning toward <b>{letter(lead)}</b> by {margin}.</> : 'No clear lean yet.'}</p>
      <div className="noesis-legend">
        <span><svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill={SUP} /></svg>supports weighs down</span>
        <span style={{ color: CHAL }}><svg width="10" height="12" aria-hidden="true"><ellipse cx="5" cy="6" rx="4" ry="5.5" fill={CHAL} /></svg>challenges lift</span>
        <span><svg width="10" height="10" aria-hidden="true"><circle cx="5" cy="5" r="4.5" fill={CTX} opacity=".55" /></svg>context: no weight</span>
      </div>
    </div>
  );
}

/** Which answer leads, and by how much; null below two answers. */
export function inquiryLead(answers: Array<{ id: string; statement: string }>, evidence: InquiryEvidence[]) {
  if (answers.length < 2) return null;
  const weights = answers.map((answer) => answerWeight(evidence, answer.id));
  const index = weights.indexOf(Math.max(...weights));
  const margin = weights[index] - Math.max(...weights.filter((_, i) => i !== index));
  return { index, answer: answers[index], margin, weights };
}
