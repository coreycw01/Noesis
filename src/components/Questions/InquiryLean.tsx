import { inquiryLean, inquiryNextMove, isInquiryClosed } from '@/lib/inquiry-state';
import type { Question } from '@/lib/types';

/** Show what has been recorded instead of measuring the inquiry against a quota. */
export function InquiryLean({ question }: { question: Question }) {
  const { candidates, evidence, lean } = inquiryLean(question);
  const answer = question.answer?.trim();
  const closed = isInquiryClosed(question);
  const preview = answer || (closed ? question.resolutionSummary?.trim() : lean?.statement);
  return (
    <div className="grid gap-2 text-sm" data-stage-tone="examine">
      {(candidates > 0 || evidence > 0) && (
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {candidates > 0 && <span><strong className="text-base tabular-nums text-foreground">{candidates}</strong> possible answer{candidates === 1 ? '' : 's'}</span>}
          {evidence > 0 && <span><strong className="text-base tabular-nums text-foreground">{evidence}</strong> {evidence === 1 ? 'piece' : 'pieces'} of evidence</span>}
        </div>
      )}
      {preview ? (
        <div className="border-l-2 border-[hsl(var(--stage)/.6)] pl-3">
          <p className="mb-1 text-xs text-muted-foreground">{answer ? 'Saved answer' : closed ? 'Resolution' : 'Evidence leans toward'}</p>
          <p className="line-clamp-3 break-words leading-5">{preview}</p>
        </div>
      ) : <p className="text-muted-foreground">{inquiryNextMove(question)}</p>}
    </div>
  );
}
