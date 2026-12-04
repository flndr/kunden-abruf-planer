import { create } from 'zustand';
import type { ISODate } from '../engine';
import type { EntryDraft } from './plan';

/** Transient UI state shared between features (not persisted). */
interface UiStore {
  /** Entry editor dialog (features/entries/EntryEditor). `id` set = editing an existing entry. */
  editor: { id?: string; draft: EntryDraft } | null;
  openEditor: (draft: EntryDraft, id?: string) => void;
  closeEditor: () => void;

  /** A date to scroll to and highlight in the calendar (e.g. clicked run-out date). */
  focusDate: ISODate | null;
  /** Bumps on every focus request so the same date can be focused twice. */
  focusNonce: number;
  focusOn: (date: ISODate) => void;

  /** Setup guide dialog (features/guide). */
  guideOpen: boolean;
  openGuide: () => void;
  closeGuide: () => void;
}

export const useUi = create<UiStore>()((set) => ({
  editor: null,
  openEditor: (draft, id) => set({ editor: { draft, id } }),
  closeEditor: () => set({ editor: null }),
  focusDate: null,
  focusNonce: 0,
  focusOn: (date) => set((s) => ({ focusDate: date, focusNonce: s.focusNonce + 1 })),
  guideOpen: false,
  openGuide: () => set({ guideOpen: true }),
  closeGuide: () => set({ guideOpen: false }),
}));
