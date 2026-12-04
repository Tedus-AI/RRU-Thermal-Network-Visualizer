import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useProjectStore } from '@/data/projectStore';

import { decideMissingProject, routeProjectId, type MissingProjectInput } from './missingProject';

const base: MissingProjectInput = {
  routeProjectId: 'FR1_RRU_starkcore',
  missingProjectId: 'FR1_RRU_starkcore',
  exists: false,
  alreadyReopened: false,
  localCatchingUp: false,
  placeUnreachable: false,
};

describe('decideMissingProject', () => {
  it('leaves a stale address for the most recent project once nothing can bring it back', () => {
    expect(decideMissingProject(base)).toBe('leave');
  });

  it('waits while the local copy is still being merged in, since it may bring the project', () => {
    expect(decideMissingProject({ ...base, localCatchingUp: true })).toBe('wait');
  });

  it('reopens the screen once the project shows up', () => {
    expect(decideMissingProject({ ...base, exists: true })).toBe('reopen');
    expect(decideMissingProject({ ...base, exists: true, localCatchingUp: true })).toBe('reopen');
  });

  it('does not loop when a reopened project still cannot be loaded', () => {
    expect(decideMissingProject({ ...base, exists: true, alreadyReopened: true })).toBe('stuck');
  });

  it('stays (and explains) while a place the project may be in needs a sign-in or permission', () => {
    expect(decideMissingProject({ ...base, placeUnreachable: true })).toBe('stuck');
  });

  it('ignores a failure about another project, and addresses without one', () => {
    expect(decideMissingProject({ ...base, missingProjectId: 'other' })).toBe('none');
    expect(decideMissingProject({ ...base, missingProjectId: null })).toBe('none');
    expect(decideMissingProject({ ...base, routeProjectId: null })).toBe('none');
  });
});

describe('routeProjectId', () => {
  it('reads the project from a screen address', () => {
    expect(routeProjectId('/project/FR1_RRU_starkcore/info')).toBe('FR1_RRU_starkcore');
    expect(routeProjectId('/project/A%20B/network')).toBe('A B');
  });

  it('is null off project addresses, for a new project, and for a malformed id', () => {
    expect(routeProjectId('/')).toBeNull();
    expect(routeProjectId('/project/new/info')).toBeNull();
    expect(routeProjectId('/project/%E0%A4%A/info')).toBeNull();
  });
});

/** An empty cache: the project being opened is in it or not, nothing else matters here. */
class MemoryStorage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.map.get(k) ?? null;
  }
  setItem(k: string, v: string) {
    this.map.set(k, v);
  }
  removeItem(k: string) {
    this.map.delete(k);
  }
}

describe('projectStore.missingProjectId', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', new MemoryStorage() as unknown as Storage);
    useProjectStore.getState().clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('names the project openProject could not find, and clears when another opens', () => {
    useProjectStore.getState().openProject('gone');
    expect(useProjectStore.getState()).toMatchObject({ status: 'error', missingProjectId: 'gone' });

    useProjectStore.getState().startNewProject();
    expect(useProjectStore.getState().missingProjectId).toBeNull();
  });

  it('clears with the store, as a reload of the workspace does', () => {
    useProjectStore.getState().openProject('gone');
    useProjectStore.getState().clear();
    expect(useProjectStore.getState().missingProjectId).toBeNull();
  });
});
