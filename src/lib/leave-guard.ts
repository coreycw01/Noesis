export const BEFORE_LEAVING_EVENT = 'noesis:before-navigation';

/** What an editor with unsaved changes is given before the page changes. */
export interface LeaveRequest {
  /** Resolve true once it is safe to leave, false to stay. */
  waitUntil: (answer: Promise<boolean>) => void;
  /** The browser's Back or Forward, rather than a link in the app. */
  traversal: boolean;
  /** Resolves once the address is the editor's again. Wait for it before showing a question. */
  ready: Promise<void>;
}

/** Asks every open editor. Null means none has anything unsaved, so nothing needs to wait. */
export function askBeforeLeaving(
  target: EventTarget,
  { traversal, ready }: Pick<LeaveRequest, 'traversal' | 'ready'> = { traversal: false, ready: Promise.resolve() },
): Promise<boolean> | null {
  const answers: Promise<boolean>[] = [];
  const detail: LeaveRequest = { waitUntil: (answer) => { answers.push(answer); }, traversal, ready };
  target.dispatchEvent(new CustomEvent(BEFORE_LEAVING_EVENT, { detail }));
  if (!answers.length) return null;
  return Promise.allSettled(answers).then((outcomes) =>
    outcomes.every((outcome) => outcome.status === 'fulfilled' && outcome.value));
}

interface HistoryEntry { key: string; index: number; url: string | null }
interface NavigationApi extends EventTarget { currentEntry: HistoryEntry | null }

function samePage(a: HistoryEntry, b: HistoryEntry) {
  if (!a.url || !b.url) return false;
  const [left, right] = [new URL(a.url), new URL(b.url)];
  return left.origin === right.origin && left.pathname === right.pathname;
}

/**
 * Gives browser Back and Forward the same save-or-ask step as links in the app.
 *
 * popstate cannot be cancelled: the address has already moved, and Next's own
 * popstate listener would change the page. While an editor has unsaved changes
 * this listener keeps the event from Next, steps back to the editor's entry, and
 * repeats the move only if the answer is to leave. It never adds a history
 * entry. Without unsaved changes it does nothing.
 *
 * It must be installed before Next starts: window listeners for popstate run in
 * the order they were added, even with capture. See src/instrumentation-client.ts.
 *
 * The Navigation API tells which way, and how far, the person went. A browser
 * without it keeps its ordinary Back.
 */
export function installHistoryGuard(win: Window): () => void {
  const navigation = (win as unknown as { navigation?: NavigationApi }).navigation;
  if (!navigation?.currentEntry) return () => undefined;

  let here: HistoryEntry = navigation.currentEntry;
  let returned: (() => void) | null = null;
  let leavingTo: string | null = null;

  const onEntryChange = (event: Event) => {
    if ((event as Event & { navigationType?: string }).navigationType !== 'traverse' && navigation.currentEntry) here = navigation.currentEntry;
  };

  const onPopState = (event: Event) => {
    const now = navigation.currentEntry;
    if (!now) return;
    if (returned) {
      // Still asking. Bring any further press back to the editor as well.
      event.stopImmediatePropagation();
      if (now.key === here.key) returned();
      else win.history.go(here.index - now.index);
      return;
    }
    const agreed = now.key === leavingTo;
    leavingTo = null;
    const distance = now.index - here.index;
    let markReturned: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => { markReturned = resolve; });
    const answer = agreed || !distance || samePage(now, here) ? null : askBeforeLeaving(win, { traversal: true, ready });
    if (!answer) {
      here = now;
      return;
    }
    event.stopImmediatePropagation();
    const editor = here.key;
    returned = markReturned;
    win.history.go(-distance);
    void Promise.all([answer, ready]).then(([leave]) => {
      returned = null;
      if (!leave || navigation.currentEntry?.key !== editor) return;
      leavingTo = now.key;
      win.history.go(distance);
    });
  };

  navigation.addEventListener('currententrychange', onEntryChange);
  win.addEventListener('popstate', onPopState);
  return () => {
    navigation.removeEventListener('currententrychange', onEntryChange);
    win.removeEventListener('popstate', onPopState);
  };
}
