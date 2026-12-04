/**
 * The project in the address bar was not found — what the shell does next.
 *
 * Opening the tool after a while usually lands on the last address it showed,
 * `/project/<id>/<screen>`. That project can be missing from the cache at the
 * moment the screen opens it, for reasons that are not the engineer's doing:
 *
 *  - it is only in the local folder, and the local copy is still being merged
 *    in behind SharePoint (`syncLocalCopy`), which adds it a few seconds later;
 *  - it lives in a place that cannot be read right now (SharePoint signed out,
 *    the folder permission lapsed), and signing in reloads everything anyway;
 *  - it is gone — deleted, or a copy that was cleaned up — and the address is
 *    simply stale.
 *
 * Every screen used to answer all three with a dead-end "無法載入專案" card
 * whose only working button was 回專案清單. Now the shell waits for the first,
 * explains the second, and for the third does what that button did: opens the
 * most recent project, and says why.
 */

export type MissingProjectAction =
  /** Nothing to do: the open project loaded, or the failure is about another. */
  | 'none'
  /** The project is in the cache now: open the screen on it again. */
  | 'reopen'
  /** The local copy is still being merged in; it may bring the project. */
  | 'wait'
  /** It is not anywhere that can be read: open the most recent project instead. */
  | 'leave'
  /** It may be in a place that needs a click (sign-in, permission): say so and stay. */
  | 'stuck';

export interface MissingProjectInput {
  /** `/project/<id>/…` of the current address; null elsewhere and for `new`. */
  routeProjectId: string | null;
  /** The project `openProject` last failed to find, while that failure stands. */
  missingProjectId: string | null;
  /** Whether the route project is in the cache now. */
  exists: boolean;
  /** The route project was already reopened once after showing up. */
  alreadyReopened: boolean;
  /** The local copy is being merged in behind SharePoint. */
  localCatchingUp: boolean;
  /** A place projects are kept in is set up but cannot be read right now. */
  placeUnreachable: boolean;
}

export function decideMissingProject(input: MissingProjectInput): MissingProjectAction {
  const { routeProjectId, missingProjectId } = input;
  if (routeProjectId == null || missingProjectId !== routeProjectId) return 'none';
  if (input.exists) {
    // Reopened once and still not loading: the entry is unreadable, and a
    // second try would only loop. The screen's own error card shows.
    return input.alreadyReopened ? 'stuck' : 'reopen';
  }
  if (input.localCatchingUp) return 'wait';
  if (input.placeUnreachable) return 'stuck';
  return 'leave';
}

/** The project id of a `/project/<id>/<screen>` address, or null. */
export function routeProjectId(pathname: string): string | null {
  const match = /^\/project\/([^/]+)\//.exec(pathname);
  if (!match) return null;
  let id: string;
  try {
    id = decodeURIComponent(match[1]);
  } catch {
    return null;
  }
  return id === 'new' ? null : id;
}
