'use client';

import { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import type { AppearanceSettings, MotionLevel } from '@/lib/types';
import { cn } from '@/lib/utils';

const LEVELS: ReadonlyArray<readonly [MotionLevel, string, string]> = [
  ['full', 'Full', 'Everything moves, the room and the sky too.'],
  ['calm', 'Calm', 'Things answer you. Nothing moves on its own.'],
  ['hover', 'Hover', 'Only what is under your pointer moves.'],
  ['off', 'Off', 'Nothing moves.'],
];

export interface QuickSettingsProps {
  appearance: Pick<AppearanceSettings, 'motionLevel' | 'reducedMotion' | 'characters'>;
  onSave: (patch: Partial<AppearanceSettings>) => Promise<unknown>;
  onOpenSettings: () => void;
}

/** Motion and characters, one press from anywhere. A choice applies at once and is saved with your other settings. */
export function QuickSettings({ appearance, onSave, onOpenSettings, className }: QuickSettingsProps & { className?: string }) {
  const [open, setOpen] = useState(false);
  const { toast } = useToast();
  const motion = appearance.motionLevel || (appearance.reducedMotion ? 'off' : 'full');
  const save = (patch: Partial<AppearanceSettings>) => void onSave(patch).catch(() => toast({ variant: 'destructive', title: 'Setting not saved', description: 'Noesis could not save this right now. Please try again.' }));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={cn('noesis-quick-settings', className)} aria-label="Motion and characters" title="Motion and characters"><SlidersHorizontal className="size-4" aria-hidden="true" /></button>
      </PopoverTrigger>
      <PopoverContent align="start" sideOffset={8} className="grid gap-4" aria-label="Motion and characters">
        <div className="grid gap-2">
          <h2 className="font-semibold">Motion</h2>
          <div className="noesis-quick-settings__levels" role="radiogroup" aria-label="Motion">
            {LEVELS.map(([level, label]) => <button key={level} type="button" role="radio" aria-checked={motion === level} onClick={() => save({ motionLevel: level, reducedMotion: level === 'off' })}>{label}</button>)}
          </div>
          <p className="text-sm text-muted-foreground">{LEVELS.find(([level]) => level === motion)?.[2]}</p>
        </div>
        <label className="flex min-h-11 items-center justify-between gap-4 border-t border-border pt-3">
          <span><span className="block font-semibold">Characters</span><span className="block text-sm text-muted-foreground">The little figures who walk your trails and bridges.</span></span>
          <Switch checked={appearance.characters !== 'hidden'} onCheckedChange={(on) => save({ characters: on ? 'shown' : 'hidden' })} aria-label="Characters" />
        </label>
        <button type="button" className="min-h-11 justify-self-start text-sm underline underline-offset-4 hover:text-accent" onClick={() => { setOpen(false); onOpenSettings(); }}>All settings</button>
      </PopoverContent>
    </Popover>
  );
}
