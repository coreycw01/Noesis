'use client';

import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * The one way to start a new record on an index page. On wide screens it is
 * the primary button at the end of the header, named "New …". On phones the
 * same action is a round + beside the search field (pass `compact`), so the
 * header stays a title and the thumb finds it where the list starts.
 */
export function CreateButton({ label, onClick, compact = false, disabled }: { label: string; onClick: () => void; compact?: boolean; disabled?: boolean }) {
  if (compact) {
    return <Button type="button" size="icon" className="size-11 rounded-full" onClick={onClick} disabled={disabled} aria-label={label} title={label}><Plus aria-hidden="true" /></Button>;
  }
  return <Button type="button" onClick={onClick} disabled={disabled}><Plus className="size-4" aria-hidden="true" />{label}</Button>;
}
