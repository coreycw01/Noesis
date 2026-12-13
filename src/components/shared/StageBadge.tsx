import { Badge } from '@/components/ui/badge';
import { NOESIS_LOOP_LABELS } from '@/lib/noesis-page-definitions';
import { deriveNoesisStage } from '@/lib/workflow-integrity';
import type { NoesisStage, PhilosophicalObjectType } from '@/lib/types';

// Display names follow the sidebar's thinking loop; the stored stage keys are
// unchanged. They are the nav's own words (NOESIS_LOOP_LABELS), so a badge on a
// record reads the same as the section the record lives in: the badge used to
// say Examine where the nav says Question, and Act where the nav says Enact.
const STAGE_LABELS: Record<NoesisStage, string> = {
  encounter: NOESIS_LOOP_LABELS.Notice,
  question: NOESIS_LOOP_LABELS.Examine,
  claim: NOESIS_LOOP_LABELS.Stand,
  test: NOESIS_LOOP_LABELS.Implement,
  revise: 'Revise',
};

const STAGE_TONES: Record<NoesisStage, string> = {
  encounter: 'encounter',
  question: 'examine',
  claim: 'claim',
  test: 'act',
  revise: 'integrate',
};

/** Which stage of the loop a record is in: a Badge with a stage-coloured rule. */
export function StageBadge({ type, stage, status, className = '' }: {
  type: PhilosophicalObjectType;
  stage?: NoesisStage;
  status?: string;
  className?: string;
}) {
  const resolved = stage || deriveNoesisStage(type, status);
  return (
    <Badge tone="stage" shape="rule" data-stage-tone={STAGE_TONES[resolved]} className={className}>
      {STAGE_LABELS[resolved]}
    </Badge>
  );
}
