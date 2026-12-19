"use client";

import { useEffect, useRef, useState } from 'react';
import { Check, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * A save that comes to the edit.
 *
 * Long pages kept their save in the header, so changing something near the
 * foot meant scrolling back to the top to keep it — and a save you cannot see
 * is a save you do not trust. This sits at the bottom of the viewport whenever
 * there is something unsaved, wherever on the page the editing is happening,
 * and is not rendered at all when there is not.
 *
 * It also has to *land*. A save used to be the bar silently ceasing to exist,
 * which is the same thing you see when you discard — so the two most different
 * outcomes on the page looked identical. Now "Saved" takes the
 * bar's place for a beat in the record's own colour before falling away.
 * Discard still just removes it, which is the difference you can see.
 */
export function UnsavedBar({
  dirty,
  saving,
  onSave,
  onDiscard,
  label = 'Unsaved changes',
  saveLabel = 'Save',
  savedLabel = 'Saved',
}: {
  dirty: boolean;
  saving?: boolean;
  onSave: () => void;
  onDiscard?: () => void;
  label?: string;
  saveLabel?: string;
  savedLabel?: string;
}) {
  /* Whether the bar is going away because the save succeeded, or because the
     edit was thrown away. Only the first earns the mark. */
  const committed = useRef(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (dirty || !committed.current) return;
    committed.current = false;
    setSaved(true);
    const done = window.setTimeout(() => setSaved(false), 1500);
    return () => window.clearTimeout(done);
  }, [dirty]);

  if (!dirty) {
    return saved
      ? <div className="noesis-unsaved noesis-unsaved--kept" role="status" aria-live="polite">
          <span className="noesis-saved"><Check className="size-4" aria-hidden="true" /> {savedLabel}</span>
        </div>
      : null;
  }

  return (
    <div className="noesis-unsaved" role="status" aria-live="polite">
      <span className="noesis-unsaved__label">{label}</span>
      {onDiscard && (
        <Button type="button" variant="ghost" size="sm" onClick={onDiscard} disabled={saving}>Discard</Button>
      )}
      <Button
        type="button"
        size="sm"
        onClick={() => { committed.current = true; onSave(); }}
        disabled={saving}
      >
        <Save className="size-4" aria-hidden="true" /> {saving ? 'Saving…' : saveLabel}
      </Button>
    </div>
  );
}
