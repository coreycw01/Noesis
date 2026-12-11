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

export function ForgeLaunchLink({ type, id }: { type: ForgeSourceType | 'position'; id: string }) {
  const pathname = usePathname() ?? '';
  if (!id) return null;
  const reviewMode = /^\/(demo|review)\//.test(pathname);
  const href = type === 'position' ? cruciblePath(id, reviewMode) : forgePath(type, id, reviewMode);
  return (
    <Button asChild variant="secondary" size="sm">
      <Link href={href}><Hammer className="size-3.5" aria-hidden="true" /> {labels[type]}</Link>
    </Button>
  );
}
