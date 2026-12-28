import {
  getNoesisRouteTarget,
  labelForNoesisRouteTarget,
  type NoesisRouteState,
  type NoesisRouteTargetType,
  type NoesisView,
} from '@/lib/noesis-routes';
import type { Metadata } from 'next';

/**
 * Stable section keys shared by both navigation styles.
 */
export const NOESIS_LOOP_STAGES = ['Notice', 'Outline', 'Examine', 'Stand', 'Implement', 'Survey'] as const;
export const NOESIS_NAV_SECTIONS = ['Today', ...NOESIS_LOOP_STAGES, 'More'] as const;
export type NoesisNavSection = typeof NOESIS_NAV_SECTIONS[number];

export const NOESIS_LOOP_LABELS: Record<NoesisNavSection, string> = {
  Today: 'My Desk',
  Notice: 'Encounter',
  Outline: 'Define',
  Examine: 'Question',
  Stand: 'Claim',
  Implement: 'Enact',
  Survey: 'Express',
  More: 'More',
};

/** Stage color token for each section (defined in theme.css as --stage-*). */
export const NOESIS_NAV_SECTION_TONE: Record<NoesisNavSection, string> = {
  Today: 'encounter',
  Notice: 'encounter',
  Outline: 'outline',
  Examine: 'examine',
  Stand: 'claim',
  Implement: 'act',
  /* Survey holds Atlas, Works and Evolution — the three pages you stand back
     on. It used to take the Review violet, which left a Work record blue and
     the page it lives on violet. It takes the blue now, so the page agrees
     with the records on it. The violet stays --stage-integrate, where Review
     still uses it. */
  Survey: 'more',
  More: 'more',
};

export function noesisPageTone(view: NoesisView, section: NoesisNavSection) {
  return view === 'home' || view === 'profile' || view === 'settings'
    ? 'theme'
    : NOESIS_NAV_SECTION_TONE[section];
}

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
    title: NOESIS_LOOP_LABELS.Today,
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
    view: 'artifacts',
    route: '/artifacts',
    title: 'Artifacts',
    purpose: 'Compose constellations from selected Collection records.',
    section: 'Survey',
    signatureExperience: 'A private builder for selecting and connecting records.',
    loadingLayout: 'studio',
  },
  {
    view: 'worlds',
    route: '/worlds',
    title: 'Worlds',
    purpose: 'Explore the possible consequences of a choice in a fictional scenario.',
    section: 'Examine',
    signatureExperience: 'A scenario with competing values and a saved decision.',
    loadingLayout: 'detail',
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
    section: 'Survey',
    signatureExperience: 'A multimodal creation studio for expressed thought.',
    loadingLayout: 'studio',
  },
  {
    view: 'context-desk',
    route: '/context-desk',
    title: 'Noesis AI',
    purpose: 'Build a named set of records you can return to, decide exactly what one request reads, and reread what every past run used.',
    section: 'More',
    signatureExperience: 'A desk where the user picks every record the assistant may read, and saves the set as a Drawer to pick up again.',
    loadingLayout: 'desk',
  },
  {
    view: 'labs',
    route: '/labs',
    title: 'Practices',
    purpose: 'Test ideas, build consistency, and uphold chosen principles through lived action.',
    section: 'Implement',
    signatureExperience: 'One lived-action workspace for exercises, experiments, practices, commitments, observations, and outcomes.',
    loadingLayout: 'detail',
  },
  {
    view: 'exercises',
    route: '/exercises',
    title: 'Thinking Room',
    purpose: 'Short exercises that sharpen how the user thinks, from their own records and from general knowledge.',
    section: 'Implement',
    signatureExperience: 'Quick games and configurable rounds drawn from general knowledge and the workspace.',
    loadingLayout: 'list',
  },
  {
    view: 'evolution',
    route: '/evolution',
    title: 'Evolution',
    purpose: 'Show meaningful changes in concepts, inquiries, positions, works, and practices over time.',
    /* Express is where you make something of your thinking: the Atlas, the
       Artifacts and the Works. Evolution is not an expression, it is the
       record of what changed, so it sits with the pages you go to about your
       thinking rather than with the pages you make on. */
    section: 'More',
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
  home: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'thinkingEvents', 'unknowns', 'goal', 'goalPreferences', 'aiSettings'],
  atlas: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'insights', 'atlasMaps', 'links', 'thinkingEvents', 'unknowns'],
  artifacts: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices'],
  worlds: [],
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
  // The same as Practices: a commitment opens inside that page, so leaving it must not drop a read the page needs.
  goals: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings', 'goal'],
  exercises: ['media', 'concepts', 'questions', 'vault', 'practices', 'links', 'drafts', 'aiSettings'],
  settings: ['preferences', 'legacyProfile', 'workspace', 'allSettings'],
};

export const NOESIS_DETAIL_DATA_REQUIREMENTS: Record<NoesisRouteTargetType, NoesisWorkspaceDataKey[]> = {
  concept: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  inquiry: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  source: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings'],
  annotation: NOESIS_PAGE_DATA_REQUIREMENTS.annotations,
  position: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'timeline', 'links', 'beliefProfiles', 'unknowns', 'aiSettings'],
  work: NOESIS_PAGE_DATA_REQUIREMENTS.writing,
  // 'goal' too, so going back from a routine to Practices does not read the commitments again.
  practice: ['media', 'concepts', 'questions', 'vault', 'drafts', 'practices', 'links', 'aiSettings', 'goal'],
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
