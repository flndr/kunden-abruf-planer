import { createJSONStorage, type StateStorage } from 'zustand/middleware';

/**
 * localStorage that never throws (sandboxed iframes, privacy modes, quota).
 * Falls back to memory so the app keeps working for the session.
 *
 * Note: when the HTML file is opened from disk (file://), Chrome and Firefox share
 * ONE storage area between all local files – hence the namespaced "kap:" keys.
 */
const memory = new Map<string, string>();

function local(): Storage | null {
  try {
    const s = window.localStorage;
    const probe = '__kap_probe__';
    s.setItem(probe, probe);
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const store = local();

export const storageAvailable = store !== null;

export const safeStorage: StateStorage = {
  getItem: (name) => {
    try {
      return store ? store.getItem(name) : (memory.get(name) ?? null);
    } catch {
      return memory.get(name) ?? null;
    }
  },
  setItem: (name, value) => {
    try {
      if (store) store.setItem(name, value);
      else memory.set(name, value);
    } catch {
      memory.set(name, value);
    }
  },
  removeItem: (name) => {
    try {
      store?.removeItem(name);
    } catch {
      /* ignore */
    }
    memory.delete(name);
  },
};

export const jsonStorage = createJSONStorage(() => safeStorage);

/** Read a raw key (used to detect data of the 2022 app under "KAP"). */
export function readRaw(name: string): string | null {
  return safeStorage.getItem(name) as string | null;
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `e${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}
