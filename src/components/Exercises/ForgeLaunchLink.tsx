'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Hammer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cruciblePath, forgePath } from '@/lib/noesis-routes';
import type { ForgeSourceType } from './ForgeContext';

/* One launcher for every collection, naming what the Forge does to that kind
   of record. A Position goes to the Crucible, which is the Forge's own way of
   putting a belief under pressure; the rest open a contextual round. */
const labels = {
  concept: 'Test my understanding',
  inquiry: 'Challenge my reasoning',
  practice: 'Examine my application',
  position: 'Challenge my belief',
} as const;

/* The Forge reached from the record it is about. The contextual round runs in
   the demo workspace today, so the launcher only appears there rather than
   sending anyone to a Forge that has lost its context. */
export function ForgeLaunchLink({ type, id }: { type: ForgeSourceType | 'position'; id: string }) {
  const pathname = usePathname() ?? '';
  if (!id || !/^\/(demo|review)\//.test(pathname)) return null;
  const href = type === 'position' ? cruciblePath(id) : forgePath(type, id);
  return (
    <Button asChild variant="secondary" size="sm">
      <Link href={href}><Hammer className="size-3.5" aria-hidden="true" /> {labels[type]}</Link>
    </Button>
  );
}
