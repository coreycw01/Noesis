'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, EyeOff, GripVertical, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DEFAULT_DESK, DESK_SECTION_NAMES, DESK_SIZES, DESK_SIZE_NAMES, dropSection, isDefaultDesk, resizeSection, showSection, stepSection,
  type DeskSection, type DeskSectionId, type DeskSize,
} from '@/lib/desk-layout';

/** My Desk's sections in the person's own order. While editing, each one carries a bar to move, size or hide it. */
export function DeskSections({ layout, onLayout, editing, sections }: {
  layout: DeskSection[];
  onLayout: (layout: DeskSection[]) => void;
  editing: boolean;
  sections: Record<DeskSectionId, ReactNode>;
}) {
  const [held, setHeld] = useState<DeskSectionId | null>(null);
  const [over, setOver] = useState<DeskSectionId | null>(null);
  const [said, setSaid] = useState('');
  const showing = layout.filter((item) => !item.hidden), hidden = layout.filter((item) => item.hidden);
  const step = (id: DeskSectionId, by: -1 | 1) => {
    const next = stepSection(layout, id, by), place = next.filter((item) => !item.hidden).findIndex((item) => item.id === id) + 1;
    onLayout(next);
    setSaid(`${DESK_SECTION_NAMES[id]} is now ${place} of ${showing.length}.`);
  };
  return <>
    {editing && <div className="noesis-desk-edit" role="group" aria-label="Edit this page">
      <p>Drag a section by its bar, or use the arrows. Saved on this device.</p>
      {hidden.map((item) => <Button key={item.id} type="button" size="sm" variant="outline" onClick={() => { onLayout(showSection(layout, item.id, true)); setSaid(`${DESK_SECTION_NAMES[item.id]} is back.`); }}><Plus className="size-4" aria-hidden="true" />{DESK_SECTION_NAMES[item.id]}</Button>)}
      <span className="noesis-desk-edit__end">
        <Button type="button" size="sm" variant="ghost" disabled={isDefaultDesk(layout)} onClick={() => { onLayout(DEFAULT_DESK.map((item) => ({ ...item }))); setSaid('Back to the original layout.'); }}>Reset</Button>
      </span>
    </div>}
    <p role="status" className="sr-only">{said}</p>
    <div className="noesis-desk-sections" data-editing={editing || undefined}>
      {showing.map((item, index) => {
        const name = DESK_SECTION_NAMES[item.id];
        return <div key={item.id} className="noesis-desk-section" data-section={item.id} data-size={item.size} data-held={held === item.id || undefined} data-over={over === item.id && held !== item.id || undefined}
          onDragOver={(event) => { if (held) { event.preventDefault(); setOver(item.id); } }}
          onDrop={(event) => { if (held) { event.preventDefault(); onLayout(dropSection(layout, held, item.id)); setHeld(null); setOver(null); } }}>
          {editing && <div className="noesis-desk-section__bar" role="group" aria-label={`Arrange ${name}`} draggable
            onDragStart={(event) => { event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); setHeld(item.id); }}
            onDragEnd={() => { setHeld(null); setOver(null); }}>
            <GripVertical className="size-4 shrink-0" aria-hidden="true" /><b>{name}</b>
            <button type="button" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => step(item.id, -1)}><ChevronUp className="size-4" /></button>
            <button type="button" aria-label={`Move ${name} down`} disabled={index === showing.length - 1} onClick={() => step(item.id, 1)}><ChevronDown className="size-4" /></button>
            <select aria-label={`Width of ${name}`} value={item.size} onChange={(event) => onLayout(resizeSection(layout, item.id, event.target.value as DeskSize))}>
              {DESK_SIZES.map((size) => <option key={size} value={size}>{DESK_SIZE_NAMES[size]}</option>)}
            </select>
            <button type="button" aria-label={`Hide ${name}`} onClick={() => { onLayout(showSection(layout, item.id, false)); setSaid(`${name} is hidden.`); }}><EyeOff className="size-4" /></button>
          </div>}
          <div className="noesis-desk-section__body" inert={editing}>{sections[item.id]}</div>
        </div>;
      })}
      {!showing.length && <p className="text-sm text-muted-foreground">Every section is hidden. Use Edit page to put one back.</p>}
    </div>
  </>;
}
