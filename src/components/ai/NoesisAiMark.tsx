'use client';

import { cn } from '@/lib/utils';
import { Orbit } from 'lucide-react';

interface NoesisAiMarkProps {
  className?: string;
}

export function NoesisAiMark({ className }: NoesisAiMarkProps) {
  return (
    <Orbit
      className={cn('inline-block shrink-0 text-[#563795] dark:text-[#d1b9ff]', className)}
      strokeWidth={2}
      aria-hidden="true"
    />
  );
}
