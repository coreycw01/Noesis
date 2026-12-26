import type { Question } from '@/lib/types';
import { InquiryScale } from '@/components/Questions/InquiryScale';

/**
 * The card's scale is the record page's scale at card size, so the two never
 * disagree: two answers on a beam with pans, three or four as one spring scale
 * each, five or more as a meter. Support sits in the pans as weights,
 * challenges lift as balloons, and the line under it names the leader.
 */
export function InquiryCardScale({ question }: { question: Question }) {
  const answers = (question.candidateAnswers || []).filter((answer) => answer.statement.trim());
  return (
    <figure className="noesis-card-scale">
      <InquiryScale compact answers={answers} evidence={question.evidenceRecords || []} />
    </figure>
  );
}
