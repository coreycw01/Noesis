"use client";

import dynamic from 'next/dynamic';
import type { ScalePage } from '@/components/Exercises/ScaleSheet';
import { GoalsPage } from '@/components/Goals/GoalsPage';
import type { SaveGoalCheckIn } from '@/lib/goal-persistence';
import type { Concept, Draft, GoalItem, GoalSettings, Media, MediaType, Practice, Question, UserProfile, VaultEntry } from '@/lib/types';

const CommitmentScale = dynamic(() => import('@/components/Exercises/ScaleSheet').then((module) => module.CommitmentScale), { ssr: false });

export interface GoalsRoutePageProps {
  /** What the Scale needs to open on a Commitment. */
  scale?: ScalePage;
  goal: GoalSettings;
  goalProgress: Partial<Record<MediaType, number>>;
  concepts: Concept[];
  inquiries: Question[];
  sources: Media[];
  positions: VaultEntry[];
  works: Draft[];
  practices: Practice[];
  profile: UserProfile;
  onSaveGoal: import('@/lib/goal-persistence').SaveGoalPlan;
  onSaveCheckIn: SaveGoalCheckIn;
  focusedGoalId: string | null;
  onOpenCommitment: (goalId: string | null) => void;
  onOpenPraxis: (method: 'practices' | 'experiments') => void;
  withinPraxis?: boolean;
  /** The warning and backup for one Commitment, beside it. */
  fuseDoor?: (goal: GoalItem) => import('react').ReactNode;
}

export function GoalsRoutePage({ scale, ...props }: GoalsRoutePageProps) {
  return <GoalsPage {...props} scaleDoor={scale && ((id) => <CommitmentScale key={`scale-${id}`} page={scale} type="commitment" id={id} />)} />;
}
