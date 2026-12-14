import {
  getNoesisRouteTarget,
  labelForNoesisRouteTarget,
  type NoesisRouteState,
  type NoesisRouteTargetType,
  type NoesisView,
} from '@/lib/noesis-routes';
import type { Metadata } from 'next';

export const NOESIS_NAV_SECTIONS = ['Today', 'Notice', 'Outline', 'Examine', 'Stand', 'Implement', 'Survey', 'More'] as const;
export type NoesisNavSection = typeof NOESIS_NAV_SECTIONS[number];

/** Ribbon labels explain the process without changing page sections or their appearance. */
export const NOESIS_LOOP_STAGES = [
  { label: 'Encounter', description: 'Collect sources and capture what stands out.' },
  { label: 'Examine', description: 'Clarify concepts and investigate questions.' },
  { label: 'Claim', description: 'Form a position and record why you hold it.' },
  { label: 'Act', description: 'Test, practice, or live by an idea in Praxis.' },
  { label: 'Reflect', description: 'See what changed and reconsider what you hold.' },
] as const;

export type NoesisLoopSection = typeof NOESIS_LOOP_STAGES[number]['label'] | 'Today' | 'More';

const LOOP_SECTION_FOR_NAV: Record<NoesisNavSection, NoesisLoopSection> = {
  Today: 'Today',
  Notice: 'Encounter',
  Outline: 'Examine',
  Examine: 'Examine',
  Stand: 'Claim',
  Implement: 'Act',
  Survey: 'Reflect',
  More: 'More',
};

export function noesisLoopSection(view: string): NoesisLoopSection | undefined {
  if (view === 'writing') return 'More';
  const page = NOESIS_PAGE_BY_VIEW[view as NoesisView];
  return page ? LOOP_SECTION_FOR_NAV[page.section] : undefined;
}

/** Stage color token for each section (defined in theme.css as --stage-*). */
export const NOESIS_NAV_SECTION_TONE: Record<NoesisNavSection, string> = {
  Today: 'encounter',
  Notice: 'encounter',
  Outline: 'outline',
  Examine: 'examine',
  Stand: 'claim',
  Implement: 'act',
  Survey: 'integrate',
  More: 'more',
};

export interface NoesisPageDefinition {
  view: NoesisView;
  route: string;
  title: string;
  purpose: string;
  section: NoesisNavSection;
  signatureExperience: string;
  loadingLayout: 'desk' | 'map' | 'list' | 'detail' | 'studio' | 'timeline';
}

export type NoesisWorkspaceDataKey =
  | 'media'
  | 'vault'
  | 'insights'
  | 'concepts'
  | 'questions'
  | 'timeline'
  | 'drafts'
  | 'practices'
  | 'atlasMaps'
  | 'links'
  | 'thinkingEvents'
  | 'beliefProfiles'
  | 'unknowns'
  | 'thinkingPatterns'
  | 'thinkingMetrics'
  | 'worksSettings'
  | 'goal'
  | 'goalPreferences'
  | 'preferences'
  | 'appearance'
  | 'legacyProfile'
  | 'workspace'
  | 'workspaceSummary'
  | 'profileDocs'
  | 'aiSettings'
  | 'allSettings';

export const NOESIS_PAGE_DEFINITIONS: NoesisPageDefinition[] = [
  {
    view: 'home',
    route: '/home',
    title: 'Today',
    purpose: 'Surface what deserves intellectual attention now and guide the next meaningful action.',
    section: 'Today',
    signatureExperience: 'A Thinking Desk for unfinished edges, provocations, recent movement, and quiet signals.',
    loadingLayout: 'desk',
  },
  {
    view: 'atlas',
    route: '/atlas',
    title: 'Atlas',
    purpose: 'Reveal the territories, tensions, dependencies, and development of the whole thinking system.',
    section: 'Survey',
    signatureExperience: 'Region and relationship maps for worldview-level diagnosis.',
    loadingLayout: 'map',
  },
  {
    view: 'concepts',
    route: '/concepts',
    title: 'Concepts',
    purpose: 'Clarify the vocabulary that organizes recurring concepts across Noesis.',
    section: 'Outline',
    signatureExperience: 'A concept laboratory for definitions, distinctions, examples, and ambiguity.',
    loadingLayout: 'detail',
  },
  {
    view: 'questions',
    route: '/inquiries',
    title: 'Inquiries',
    purpose: 'Investigate recurring questions with evidence, assumptions, unknowns, and working answers.',
    section: 'Examine',
    signatureExperience: 'Structured investigation workspaces rather than saved question cards.',
    loadingLayout: 'detail',
  },
  {
    view: 'library',
    route: '/library',
    title: 'Library',
    purpose: 'Process sources through capture, annotations, claims, concepts, connections, and reflection.',
    section: 'Notice',
    signatureExperience: 'An active reading, listening, and viewing desk.',
    loadingLayout: 'detail',
  },
  {
    view: 'source-index',
    route: '/sources',
    title: 'Source Index',
    purpose: 'Browse, filter, and manage every source feeding the workspace.',
    section: 'Notice',
    signatureExperience: 'A high-density source command center.',
    loadingLayout: 'list',
  },
  {
    view: 'annotations',
    route: '/annotations',
    title: 'Annotations',
    purpose: 'Turn captured highlights, thoughts, questions, and claims into usable thought.',
    section: 'Notice',
    signatureExperience: 'A distillation inbox with processing states and batch actions.',
    loadingLayout: 'list',
  },
  {
    view: 'vault',
    route: '/positions',
    title: 'Positions',
    purpose: 'State, challenge, revise, and test what the user currently believes.',
    section: 'Stand',
    signatureExperience: 'A belief workbench with evidence, counterpositions, stress tests, and biography.',
    loadingLayout: 'detail',
  },
  {
    view: 'writing',
    route: '/works',
    title: 'Works',
    purpose: 'Create writing, notes, recordings, drawings, and external-document artifacts.',
    section: 'Stand',
    signatureExperience: 'A multimodal creation studio for expressed thought.',
    loadingLayout: 'studio',
  },
  {
    view: 'context-desk',
    route: '/context-desk',
    title: 'Noesis AI',
    purpose: 'Reread every kept AI result, and bring selected records together for a focused, bounded contextual review.',
    section: 'More',
    signatureExperience: 'A deliberate review desk where the user chooses every record the assistant may consider.',
    loadingLayout: 'desk',
  },
  {
    view: 'labs',
    route: '/labs',
    title: 'Praxis',
    purpose: 'Test ideas, build consistency, and uphold chosen principles through lived action.',
    section: 'Implement',
    signatureExperience: 'One lived-action workspace for exercises, experiments, practices, commitments, observations, and outcomes.',
    loadingLayout: 'detail',
  },
  {
    view: 'evolution',
    route: '/evolution',
    title: 'Evolution',
    purpose: 'Show meaningful changes in concepts, inquiries, positions, works, and practices over time.',
    section: 'Survey',
    signatureExperience: 'A time-lapse of thought driven by thinking events.',
    loadingLayout: 'timeline',
  },
  {
    view: 'profile',
    route: '/profile',
    title: 'Profile',
    purpose: 'Show identity, intellectual orientation, tendencies, unknowns, and belief development.',
    section: 'More',
    signatureExperience: 'A thinking portrait with evidence-backed metacognitive observations.',
    loadingLayout: 'detail',
  },
  {
    view: 'goals',
    route: '/goals',
    title: 'Commitments',
    purpose: 'Connect what the user says matters to the practices through which it is lived.',
    section: 'Implement',
    signatureExperience: 'A Say/Do bridge between held positions and repeated practice.',
    loadingLayout: 'list',
  },
  {
    view: 'exercises',
    route: '/exercises',
    title: 'Exercises',
    purpose: 'Short exercises that sharpen how the user thinks, from their own records and from general knowledge.',
    section: 'Implement',
    signatureExperience: 'A card table with two decks; every card ends with an action on a real record or page.',
    loadingLayout: 'list',
  },
  {
    view: 'settings',
    route: '/settings',
    title: 'Settings',
    purpose: 'Control account, appearance, workspace, privacy, data, and developer behavior.',
    section: 'More',
    signatureExperience: 'A functional control room for app behavior.',
    loadingLayout: 'detail',
  },
];

export const NOESIS_PAGE_BY_VIEW = NOESIS_PAGE_DEFINITIONS.reduce((acc, page) => {
  acc[page.view] = page;
  return acc;
}, {} as Record<NoesisView, NoesisPageDefinition>);

export const NOESIS_PAGE_DATA_REQUIREMENTS: Record<NoesisView, NoesisWorkspaceDataKey[]> = {
  home: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'thinkingEvents', 'unknowns', 'goal', 'goalPreferences'],
  atlas: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'insights', 'atlasMaps', 'links', 'thinkingEvents', 'unknowns'],
  concepts: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'insights', 'links', 'aiSettings'],
  questions: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  library: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'aiSettings'],
  'source-index': ['media', 'questions', 'vault', 'drafts', 'practices'],
  annotations: ['media', 'concepts', 'questions', 'vault', 'aiSettings'],
  vault: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'beliefProfiles', 'unknowns', 'aiSettings'],
  writing: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'preferences', 'worksSettings'],
  'context-desk': ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'aiSettings'],
  labs: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings', 'goal'],
  evolution: ['media', 'vault', 'timeline', 'thinkingEvents', 'unknowns', 'thinkingPatterns', 'aiSettings'],
  profile: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'thinkingEvents', 'beliefProfiles', 'unknowns', 'thinkingPatterns', 'thinkingMetrics', 'legacyProfile', 'workspace', 'profileDocs', 'aiSettings'],
  goals: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'goal'],
  exercises: ['media', 'concepts', 'questions', 'vault', 'practices', 'links'],
  settings: ['preferences', 'legacyProfile', 'workspace', 'allSettings'],
};

export const NOESIS_DETAIL_DATA_REQUIREMENTS: Record<NoesisRouteTargetType, NoesisWorkspaceDataKey[]> = {
  concept: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  inquiry: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  source: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  annotation: NOESIS_PAGE_DATA_REQUIREMENTS.annotations,
  position: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'beliefProfiles', 'unknowns', 'aiSettings'],
  work: NOESIS_PAGE_DATA_REQUIREMENTS.writing,
  practice: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
};

export const NOESIS_SHELL_SUMMARY_REQUIREMENTS: NoesisWorkspaceDataKey[] = [
  'preferences',
  'appearance',
  'media',
  'concepts',
  'questions',
  'vault',
  'drafts',
  'practices',
  'timeline',
  'legacyProfile',
  'workspace',
  'workspaceSummary',
];

export const NOESIS_DATA_REQUIREMENT_LABELS: Record<NoesisWorkspaceDataKey, string> = {
  worksSettings: 'Works defaults',
  goalPreferences: 'Commitment preferences',
  media: 'Sources',
  vault: 'Positions',
  insights: 'Position drafts',
  concepts: 'Concepts',
  questions: 'Inquiries',
  timeline: 'Timeline',
  drafts: 'Works',
  practices: 'Practices',
  atlasMaps: 'Atlas maps',
  links: 'Links',
  thinkingEvents: 'Thinking events',
  beliefProfiles: 'Belief profiles',
  unknowns: 'Unknowns',
  thinkingPatterns: 'Thinking patterns',
  thinkingMetrics: 'Thinking metrics',
  goal: 'Goals',
  preferences: 'Preferences',
  appearance: 'Appearance',
  legacyProfile: 'Profile',
  workspace: 'Workspace',
  workspaceSummary: 'Workspace summary',
  profileDocs: 'Profile docs',
  aiSettings: 'AI settings',
  allSettings: 'Settings',
};

export function pageNeedsData(view: NoesisView, key: NoesisWorkspaceDataKey) {
  return NOESIS_PAGE_DATA_REQUIREMENTS[view]?.includes(key) ?? false;
}

export function dataRequirementsForNoesisRoute(routeState: NoesisRouteState) {
  const routeTarget = getNoesisRouteTarget(routeState);
  return routeTarget
    ? NOESIS_DETAIL_DATA_REQUIREMENTS[routeTarget.type]
    : NOESIS_PAGE_DATA_REQUIREMENTS[routeState.view] || [];
}

export function routeNeedsData(routeState: NoesisRouteState, key: NoesisWorkspaceDataKey) {
  return dataRequirementsForNoesisRoute(routeState).includes(key);
}

export function shellNeedsSummaryData(key: NoesisWorkspaceDataKey) {
  return NOESIS_SHELL_SUMMARY_REQUIREMENTS.includes(key);
}

export function metadataForNoesisView(view: NoesisView, detailLabel?: string): Metadata {
  const page = NOESIS_PAGE_BY_VIEW[view];
  const title = detailLabel ? `${detailLabel} - ${page.title} | Noesis` : `${page.title} | Noesis`;
  return {
    title,
    description: page.purpose,
  };
}

export function metadataForNoesisDetail(
  view: NoesisView,
  targetType: NoesisRouteTargetType,
  _targetId?: string,
): Metadata {
  const page = NOESIS_PAGE_BY_VIEW[view];
  const target = labelForNoesisRouteTarget(targetType);

  return {
    title: `${target.owner} ${target.singular} | Noesis`,
    description: page.purpose,
  };
}

export function metadataForNoesisRouteState(
  routeState: NoesisRouteState,
  workspaceLabel?: string,
): Metadata {
  const routeTarget = getNoesisRouteTarget(routeState);
  const suffix = workspaceLabel ? ` - ${workspaceLabel}` : '';

  if (routeTarget) {
    const page = NOESIS_PAGE_BY_VIEW[routeState.view];
    const target = labelForNoesisRouteTarget(routeTarget.type);
    return {
      title: `${target.owner} ${target.singular}${suffix} | Noesis`,
      description: page.purpose,
    };
  }

  return metadataForNoesisView(routeState.view, workspaceLabel);
}
