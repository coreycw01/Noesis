"use client";

import { Save } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * A save that comes to the edit.
 *
 * Long pages kept their save in the header, so changing something near the
 * foot meant scrolling back to the top to keep it — and a save you cannot see
 * is a save you do not trust. This sits at the bottom of the viewport whenever
 * there is something unsaved, wherever on the page the editing is happening,
 * and is not rendered at all when there is not.
 */
export function UnsavedBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  label = 'Unsaved changes',
  saveLabel = 'Save',
}: {
  dirty: boolean;
  saving?: boolean;
  onSave: () => void;
  onDiscard?: () => void;
  label?: string;
  saveLabel?: string;
}) {
  if (!dirty) return null;
  return (
    <div className="noesis-unsaved" role="status" aria-live="polite">
      <span className="noesis-unsaved__label">{label}</span>
      {onDiscard && (
        <Button type="button" variant="ghost" size="sm" onClick={onDiscard} disabled={saving}>Discard</Button>
      )}
      <Button type="button" size="sm" onClick={onSave} disabled={saving}>
        <Save className="size-4" aria-hidden="true" /> {saving ? 'Saving…' : saveLabel}
      </Button>
    </div>
  );
}
