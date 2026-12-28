/* What is picked on the Artifact map, where the camera was sent for it, and
   whether the keyboard is still to follow. Kept in one place so the three can
   never disagree: nothing here may name something the map no longer holds. */

/** What the camera was last sent to. It keeps it in frame while the map or the panel changes size. */
export type MapAim = { at: 'home' } | { at: 'sky'; name: string } | { at: 'artifact'; id: string } | { at: 'record'; id: string; key: string };

export interface MapSelectionState {
  id: string; key: string; sky: string;
  /** Null once the person takes hold of the map. */
  aim: MapAim | null;
  /** The panel's heading takes focus as soon as it shows what was picked. */
  waiting: boolean;
  /** Counts the times a selection left the map without being closed. */
  lost: number;
}

/** The Artifacts on the map, with the records each one holds. */
export type MapGround = readonly { id: string; constellation: string; keys: readonly string[] }[];

export type MapSelectionAction =
  | { type: 'pick'; id?: string; key?: string; sky?: string }
  /** Nothing picked; `home` also sends the camera to the overview. */
  | { type: 'cleared'; home: boolean }
  /** The person dragged, pinched or zoomed. */
  | { type: 'held' }
  /** The map came to rest over something. `aim` pulls the camera on to it. */
  | { type: 'passed'; id: string; key?: string; aim?: MapAim }
  /** The heading took focus. */
  | { type: 'focused' }
  | { type: 'renamed'; from: string; to: string }
  /** The Artifacts on the map changed. */
  | { type: 'drawn'; ground: MapGround };

export const nothingPicked: MapSelectionState = { id: '', key: '', sky: '', aim: { at: 'home' }, waiting: false, lost: 0 };

export function mapSelection(state: MapSelectionState, action: MapSelectionAction): MapSelectionState {
  switch (action.type) {
    case 'pick': {
      const { id = '', key = '', sky = '' } = action;
      const aim: MapAim = id ? key ? { at: 'record', id, key } : { at: 'artifact', id } : sky ? { at: 'sky', name: sky } : { at: 'home' };
      return { ...state, id, key, sky, aim, waiting: true };
    }
    case 'cleared':
      return { ...state, id: '', key: '', sky: '', aim: action.home ? { at: 'home' } : state.aim, waiting: false };
    case 'held':
      return state.aim || state.waiting ? { ...state, aim: null, waiting: false } : state;
    case 'passed':
      return { ...state, id: action.id, key: action.key ?? '', sky: '', aim: action.aim ?? state.aim };
    case 'focused':
      return state.waiting ? { ...state, waiting: false } : state;
    case 'renamed':
      return {
        ...state, sky: state.sky === action.from ? action.to : state.sky,
        aim: state.aim?.at === 'sky' && state.aim.name === action.from ? { at: 'sky', name: action.to } : state.aim,
      };
    case 'drawn': {
      const artifact = action.ground.find(({ id }) => id === state.id);
      const gone = (state.id && !artifact) || (state.sky && !action.ground.some(({ constellation }) => constellation === state.sky));
      if (gone) return { ...nothingPicked, lost: state.lost + 1 };
      if (state.key && !artifact?.keys.includes(state.key)) return { ...state, key: '', aim: state.aim && { at: 'artifact', id: state.id } };
      return state;
    }
  }
}
