'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Hammer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { forgePath } from '@/lib/noesis-routes';
import type { ForgeSourceType } from './ForgeContext';

const labels = {
  concept: 'Test my understanding',
  inquiry: 'Challenge my reasoning',
  practice: 'Examine my application',
} as const;

export function ForgeLaunchLink({ type, id }: { type: ForgeSourceType; id: string }) {
  const pathname = usePathname() ?? '';
  if (!id) return null;
  const reviewMode = /^\/(demo|review)\//.test(pathname);
  const href = forgePath(type, id, reviewMode);
  return (
    <Button asChild variant="secondary" size="sm">
      <Link href={href}><Hammer className="size-3.5" aria-hidden="true" /> {labels[type]}</Link>
    </Button>
  );
}
