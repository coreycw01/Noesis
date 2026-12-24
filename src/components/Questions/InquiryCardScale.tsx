import type { Question } from '@/lib/types';
import { inquiryLead, letter } from '@/components/Questions/InquiryScale';

/**
 * The card's still scale: one beam, a lettered weight hanging for each
 * possible answer (A, B, C…). The heavier the evidence on an answer, the
 * lower it hangs; the leader hangs lowest and is lit. A tie hangs level.
 * With fewer than two answers there is nothing to weigh yet.
 */
export function InquiryCardScale({ question }: { question: Question }) {
  const answers = (question.candidateAnswers || []).slice(0, 5);
  const lead = inquiryLead(answers, question.evidenceRecords || []);
  if (!lead) return <p className="noesis-card-scale__empty">Add a second answer to weigh them.</p>;
  const { weights, index, margin } = lead;
  const low = Math.min(...weights), high = Math.max(...weights);
  const tie = margin <= 0;
  const W = 220, n = answers.length, gap = (W - 40) / Math.max(1, n - 1);
  const drop = (w: number) => 14 + (high === low ? 8 : ((w - low) / (high - low)) * 18);
  return (
    <figure className="noesis-card-scale" data-tie={tie || undefined}>
      <svg viewBox={`0 0 ${W} 66`} role="img" aria-label={tie ? 'The answers weigh the same so far' : `Leaning toward answer ${letter(index)}`}>
        <line className="noesis-card-scale__post" x1={W / 2} y1="4" x2={W / 2} y2="10" />
        <g className="noesis-card-scale__beam" style={{ ['--tilt' as string]: `${tie ? 0 : ((20 + index * gap) - W / 2) / (W / 2) * 5}deg` }}>
          <line x1="20" y1="10" x2={W - 20} y2="10" />
          {answers.map((answer, i) => {
            const x = 20 + i * gap, y = 10 + drop(weights[i]);
            const leader = !tie && i === index;
            return (
              <g key={answer.id} className="noesis-card-scale__hang" data-leader={leader || undefined} style={{ ['--i' as string]: i }}>
                <line x1={x} y1="10" x2={x} y2={y - 9} />
                <circle cx={x} cy={y} r="9" />
                <text x={x} y={y + 3.5}>{letter(i)}</text>
              </g>
            );
          })}
        </g>
      </svg>
      <figcaption className="noesis-card-scale__line">
        {tie ? 'Level: no answer leads yet' : <>Leaning <b>{letter(index)}</b>: <span className="italic">{answers[index].statement}</span></>}
      </figcaption>
    </figure>
  );
}
