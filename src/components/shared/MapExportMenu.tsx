'use client';

import { useState } from 'react';
import { Download } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useToast } from '@/hooks/use-toast';
import type { MapExportFormat } from '@/lib/map-export';

/** The maps' one export control: save the whole map as a PNG image or a PDF page. */
export function MapExportMenu({ onExport, className, label = 'Export map' }: { onExport: (format: MapExportFormat) => Promise<void>; className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const { toast } = useToast();
  const run = async (format: MapExportFormat) => {
    setBusy(true);
    try { await onExport(format); toast({ title: format === 'png' ? 'Map saved as PNG' : 'Map saved as PDF' }); }
    catch (error) { toast({ variant: 'destructive', title: 'Map not exported', description: error instanceof Error ? error.message : 'Try again.' }); }
    finally { setBusy(false); }
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className={className} aria-label={label} title={label} disabled={busy}><Download size={16} aria-hidden="true" /></button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void run('png')}>Save as PNG</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void run('pdf')}>Save as PDF</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
