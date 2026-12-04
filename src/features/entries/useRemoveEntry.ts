import type { Entry } from '../../engine';
import { useI18n } from '../../i18n';
import { usePlan } from '../../store/plan';
import { showToast } from '../io/toast';

/** Remove an entry and offer "Undo" in a toast (shared by the list and the editor). */
export function useRemoveEntry() {
  const { m } = useI18n();
  const removeEntry = usePlan((s) => s.removeEntry);
  const addEntry = usePlan((s) => s.addEntry);
  return (entry: Entry) => {
    removeEntry(entry.id);
    const { id: _id, ...draft } = entry;
    showToast({ message: m.entries.deleted, action: { label: m.entries.undo, run: () => addEntry(draft) } });
  };
}
