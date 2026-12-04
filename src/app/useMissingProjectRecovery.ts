/**
 * Carries out `decideMissingProject` for the shell — see `missingProject.ts`
 * for why the project in the address bar can be missing when a screen opens.
 *
 * Returns the current decision, so the shell can hold the screen back (and
 * show "opening…") while it waits, reopens or moves on, instead of flashing
 * the screen's own "無法載入專案" card in between.
 */

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { useFolderStore } from '@/data/folderStore';
import { projectIdExists } from '@/data/persistence';
import { useProjectStore } from '@/data/projectStore';
import { toast } from '@/ui/toast';

import { decideMissingProject, routeProjectId, type MissingProjectAction } from './missingProject';

/** Whether the cache holds the project; a cache that cannot be read holds nothing usable. */
function cached(projectId: string): boolean {
  try {
    return projectIdExists(projectId);
  } catch {
    return false;
  }
}

export function useMissingProjectRecovery(): MissingProjectAction {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const routeId = routeProjectId(pathname);

  const missingProjectId = useProjectStore((s) => s.missingProjectId);
  // The list is what changes when the local copy merges a project in.
  const projects = useProjectStore((s) => s.projects);
  const localCatchingUp = useFolderStore((s) => s.syncing);
  const placeUnreachable = useFolderStore(
    (s) =>
      (s.sharepoint.enabled && s.sharepoint.status !== 'connected') ||
      (s.handle != null && s.status === 'needs_permission'),
  );
  const [reopenedId, setReopenedId] = useState<string | null>(null);

  const watching = routeId != null && missingProjectId === routeId;
  const exists =
    watching && (projects.some((project) => project.project_id === routeId) || cached(routeId));

  const action = decideMissingProject({
    routeProjectId: routeId,
    missingProjectId,
    exists,
    alreadyReopened: reopenedId != null && reopenedId === routeId,
    localCatchingUp,
    placeUnreachable,
  });

  // One redirect per missing address: StrictMode runs effects twice in dev,
  // and the toast should not.
  const left = useRef<string | null>(null);

  useEffect(() => {
    if (action !== 'leave') left.current = null;
    if (routeId == null) return;
    if (action === 'reopen') {
      setReopenedId(routeId);
      // The screen comes back through its ordinary loading path and opens the
      // project itself, so every store it reads is loaded for it, not just
      // the project record.
      useProjectStore.setState({ status: 'loading', error: null, missingProjectId: null });
      return;
    }
    if (action === 'leave' && left.current !== routeId) {
      left.current = routeId;
      toast.warning(
        `找不到上次開啟的專案「${routeId}」（可能已刪除或改名），已改開最近使用的專案。`,
      );
      // `/` opens the most recently updated project (App.tsx `Landing`) —
      // what 回專案清單 did by hand. Replaced, so Back does not return here.
      navigate('/', { replace: true });
    }
  }, [action, routeId, navigate]);

  return action;
}
