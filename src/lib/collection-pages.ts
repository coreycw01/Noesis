/* One definition per collection page: the views it offers, the view it opens
   on, what its information button says, and the settings a person can change
   from its ⋯ menu.

   Every collection used to decide these things inside its own component — one
   page remembered the last view, one had a separate card-or-split switch, one
   offered two views and another three — so the same control behaved
   differently depending on where you met it. The settings live here, on this
   device only: they are a convenience for one person on one screen, and
   nothing about them belongs in the workspace's records. */

export type CollectionId = 'concepts' | 'annotations' | 'inquiries' | 'positions' | 'routines' | 'experiments' | 'works';

export interface CollectionViewDef {
  id: string;
  label: string;
  /** One line for the information panel and the ⋯ menu. */
  purpose: string;
}

export interface CollectionDef {
  id: CollectionId;
  /** What the page is called in the menu: "Concepts page". */
  title: string;
  views: readonly CollectionViewDef[];
  /** The view a page opens on when the person has not chosen one. */
  defaultView: string;
  defaultReason: string;
  /** The page has a "Recently opened" strip under its header. */
  recent?: boolean;
  about: {
    record: string;
    moves: readonly string[];
    leads: string;
  };
}

const TABLE = (rows: string): CollectionViewDef => ({ id: 'table', label: 'Table', purpose: `A dense table of ${rows}, for sorting and scanning many at once.` });

export const COLLECTIONS: Record<CollectionId, CollectionDef> = {
  concepts: {
    id: 'concepts',
    title: 'Concepts page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each concept as a card, with its maturity and what it still needs.' },
      { id: 'split', label: 'Split', purpose: 'The list beside a preview of the selected concept: its definition, boundary and relations.' },
      { id: 'list', label: 'Dictionary', purpose: 'Every concept on one line with its definition, maturity and what it still needs: the vocabulary at a glance.' },
    ],
    defaultView: 'split',
    defaultReason: 'You scan the vocabulary and read one concept without leaving the list.',
    recent: true,
    about: {
      record: 'A concept is a word you use on purpose: a working definition in your own words, examples it does and does not fit, and the concepts beside it.',
      moves: [
        'Name it and write a working definition.',
        'Test the definition on examples until you know where it breaks.',
        'Place it beside what it is the same as, what it is easily confused with, and what it opposes.',
        'It matures as the definition, the boundary and the relations fill in.',
      ],
      leads: 'Concepts tag your sources, annotations, inquiries and positions, so each concept gathers everything that uses the word.',
    },
  },
  annotations: {
    id: 'annotations',
    title: 'Annotations page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each note as a notebook page: the line, what it does, and where it came from.' },
      { id: 'source', label: 'By source', purpose: 'A notebook for each book, article or talk: one note to a page.' },
      TABLE('notes with their type, state, source and location'),
    ],
    defaultView: 'cards',
    defaultReason: 'Notes are for reading, and the notebook page is the easiest form to read.',
    about: {
      record: 'An annotation is a line you kept from a source, or a thought, question or connection you wrote beside it.',
      moves: [
        'Capture it while you read, listen or watch.',
        'Mark what it does: an excerpt, a thought, a question or a connection.',
        'Tag the concepts it touches.',
        'Carry it on: a question can open an inquiry, and a claim can support a position.',
      ],
      leads: 'Every annotation stays tied to its source. The ones you carry on also show inside the inquiry or position they fed.',
    },
  },
  inquiries: {
    id: 'inquiries',
    title: 'Inquiries page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each inquiry with its scale, how far it has come, and the next step.' },
      { id: 'board', label: 'Board', purpose: 'Inquiries in columns by stage, each one in exactly one column.' },
      TABLE('inquiries with their state, source and next step'),
    ],
    defaultView: 'cards',
    defaultReason: 'Each card carries its scale and next step, which is what you choose an inquiry by.',
    recent: true,
    about: {
      record: 'An inquiry is a question you keep returning to, worked through possible answers and the evidence for each.',
      moves: [
        'Frame it: why it matters, what you currently think, and what you are assuming.',
        'Write at least two possible answers.',
        'Weigh evidence on each. The scale tips toward the better supported answer.',
        'Resolve it: say which answer, and why.',
      ],
      leads: 'Evidence comes from sources, annotations and practices. A resolved inquiry can become a position.',
    },
  },
  positions: {
    id: 'positions',
    title: 'Positions page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each position with its statement and its fire.' },
      { id: 'calibration', label: 'Calibration', purpose: 'Every position plotted by how sure you say you are against how much of its grounds support it.' },
      TABLE('positions with confidence, pressure, health and the next action'),
    ],
    defaultView: 'cards',
    defaultReason: 'The fire on each card shows at a glance which beliefs are running ahead of their grounds.',
    recent: true,
    about: {
      record: 'A position is something you believe, stated with a confidence, with the grounds for it and against it.',
      moves: [
        'State the claim and how sure you are.',
        'Record what supports it and what challenges it.',
        'Watch the fire: it flares when your confidence runs more than fifteen points past your grounds.',
        'Test one angle at a time, and revise it when the grounds change.',
      ],
      leads: 'Positions are fed by inquiries and annotations, tested by practices, and gathered under concepts.',
    },
  },
  routines: {
    id: 'routines',
    title: 'Routines page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each routine with its fortnight of check-ins and its next step.' },
      { id: 'fortnight', label: 'Fortnight', purpose: 'Every routine against the same fourteen days. Habits check in for today in one tap.' },
      TABLE('routines with their type, status and progress'),
    ],
    defaultView: 'fortnight',
    defaultReason: 'Routines are checked in every day, and the fortnight puts each check-in one tap away beside the others.',
    about: {
      record: 'A routine is one repeatable action you mean to keep doing, checked in each time you do it.',
      moves: [
        'Choose the action, and the position or inquiry it tests.',
        'Check in each day: kept or missed.',
        'Read the fortnight for the pattern.',
        'Review the run, and carry what it showed into a position or an inquiry.',
      ],
      leads: 'A routine tests a position or an inquiry. What it shows can revise them.',
    },
  },
  experiments: {
    id: 'experiments',
    title: 'Experiments page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each experiment with its prediction and its next step.' },
      { id: 'fortnight', label: 'Fortnight', purpose: 'Every experiment against the same fourteen days of observations.' },
      TABLE('experiments with their type, status and progress'),
    ],
    defaultView: 'cards',
    defaultReason: 'Experiments are few and bounded, and each card shows the prediction you are testing.',
    about: {
      record: 'An experiment is a bounded test: a prediction, a set number of days, and what you observe.',
      moves: [
        'Write the prediction, and how you will observe the result.',
        'Record an observation each time.',
        'Conclude: did the result support the prediction?',
        'Carry the result into the position or inquiry it bears on.',
      ],
      leads: 'An experiment answers to a position or an inquiry, and its conclusion can revise them.',
    },
  },
  works: {
    id: 'works',
    title: 'Works page',
    views: [
      { id: 'cards', label: 'Cards', purpose: 'Each work with its opening lines, its state and what it draws on.' },
      TABLE('works with their type, status and links'),
    ],
    defaultView: 'cards',
    defaultReason: 'You recognise a work by its opening lines, and the card shows them.',
    recent: true,
    about: {
      record: 'A work is an idea given a form: a document, a note or a recording.',
      moves: [
        'Start with the smallest form that lets the idea move.',
        'Draw in the sources, concepts, inquiries and positions it stands on.',
        'Revise it until it says what you mean.',
        'Mark it final when it can stand without you.',
      ],
      leads: 'A work can be shared, exported, or sent back as new inquiries and positions.',
    },
  },
};

export interface CollectionSettings {
  /** The view chosen in the ⋯ menu; unset means the page's own default. */
  defaultView?: string;
  /** Views taken out of the switch. Never all of them. */
  hidden?: string[];
  /** Open on the view used last instead of the default. */
  rememberLast?: boolean;
  /** Show the "Recently opened" strip, where the page has one. */
  showRecent?: boolean;
}

export const COLLECTION_SETTINGS_KEY = 'noesis:collection-settings';

const viewIds = (def: CollectionDef) => def.views.map((view) => view.id);

/** Settings as saved on this device, keeping only what still makes sense. */
export function readCollectionSettings(raw: string | null): Partial<Record<CollectionId, CollectionSettings>> {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Partial<Record<CollectionId, CollectionSettings>> = {};
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      const def = COLLECTIONS[id as CollectionId];
      if (!def || !value || typeof value !== 'object' || Array.isArray(value)) continue;
      out[def.id] = cleanSettings(def, value as CollectionSettings);
    }
    return out;
  } catch {
    return {};
  }
}

/* A view that no longer exists is dropped; hiding every view is not a state
   the page can show, so it reads as hiding none. */
export function cleanSettings(def: CollectionDef, settings: CollectionSettings): CollectionSettings {
  const ids = viewIds(def);
  const hidden = Array.isArray(settings.hidden) ? [...new Set(settings.hidden.filter((id) => typeof id === 'string' && ids.includes(id)))] : [];
  const out: CollectionSettings = {};
  if (hidden.length && hidden.length < ids.length) out.hidden = hidden;
  if (typeof settings.defaultView === 'string' && ids.includes(settings.defaultView)) out.defaultView = settings.defaultView;
  if (settings.rememberLast === true) out.rememberLast = true;
  if (settings.showRecent === false) out.showRecent = false;
  return out;
}

export function visibleViews(def: CollectionDef, settings: CollectionSettings): CollectionViewDef[] {
  const hidden = new Set(cleanSettings(def, settings).hidden ?? []);
  return def.views.filter((view) => !hidden.has(view.id));
}

/**
 * The view a page opens on. The person's own choice wins; then the account's
 * "Table" preference from Settings, where the page has a table; then the
 * page's own default. A hidden view is never the answer.
 */
export function resolveDefaultView(def: CollectionDef, settings: CollectionSettings, accountDefault?: string): string {
  const visible = visibleViews(def, settings).map((view) => view.id);
  const clean = cleanSettings(def, settings);
  const accountView = accountDefault === 'table' ? (visible.includes('table') ? 'table' : def.id === 'concepts' ? 'list' : undefined) : undefined;
  for (const candidate of [clean.defaultView, accountView, def.defaultView]) {
    if (candidate && visible.includes(candidate)) return candidate;
  }
  return visible[0];
}

/** Where the page opens: this tab's current view, then the last one if the person asked for that, then the default. */
export function initialView(def: CollectionDef, settings: CollectionSettings, accountDefault: string | undefined, saved: { session?: string | null; last?: string | null }): string {
  const visible = visibleViews(def, settings).map((view) => view.id);
  if (saved.session && visible.includes(saved.session)) return saved.session;
  if (settings.rememberLast && saved.last && visible.includes(saved.last)) return saved.last;
  return resolveDefaultView(def, settings, accountDefault);
}

/* Showing or hiding a view. The last visible view cannot be hidden. Hiding
   the default view moves the default to the first view still showing, so the
   page always has somewhere to open. */
export function setViewHidden(def: CollectionDef, settings: CollectionSettings, id: string, hide: boolean): CollectionSettings {
  const clean = cleanSettings(def, settings);
  const hidden = new Set(clean.hidden ?? []);
  if (hide) {
    if (!viewIds(def).includes(id)) return clean;
    if (visibleViews(def, clean).length <= 1 && !hidden.has(id)) return clean;
    hidden.add(id);
  } else {
    hidden.delete(id);
  }
  const next: CollectionSettings = { ...clean, hidden: [...hidden] };
  if (next.defaultView && hidden.has(next.defaultView)) delete next.defaultView;
  if (hide && !next.defaultView && hidden.has(def.defaultView)) {
    next.defaultView = def.views.find((view) => !hidden.has(view.id))?.id;
  }
  return cleanSettings(def, next);
}

export function isDefaultSettings(settings: CollectionSettings): boolean {
  return Object.keys(settings).length === 0;
}
