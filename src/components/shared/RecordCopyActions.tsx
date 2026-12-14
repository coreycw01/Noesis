'use client';

import { useEffect, useState } from 'react';
import { Copy, Link2, Share2 } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { toast } from '@/hooks/use-toast';
import { pathForNoesisRouteTarget, type NoesisRouteTarget } from '@/lib/noesis-routes';

async function copyText(text: string, confirmation: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast({ title: confirmation });
  } catch {
    toast({
      title: 'Could not copy to clipboard',
      description: 'Check clipboard access in your browser and try again.',
      variant: 'destructive',
    });
  }
}

export function CopyTextItem({ label, text, confirmation }: {
  label: string;
  text: string;
  confirmation: string;
}) {
  return (
    <DropdownMenuItem disabled={!text.trim()} onSelect={() => void copyText(text, confirmation)}>
      <Copy aria-hidden="true" className="mr-2 size-4" /> {label}
    </DropdownMenuItem>
  );
}

export function CopyRecordLink({ target }: { target: NoesisRouteTarget }) {
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { setCanShare(typeof navigator.share === 'function'); }, []);

  function recordUrl() {
    const reviewMode = /^\/(demo|review)(\/|$)/.test(window.location.pathname);
    return new URL(pathForNoesisRouteTarget(target, { reviewMode }), window.location.origin).href;
  }

  async function shareLink() {
    try {
      await navigator.share({ url: recordUrl() });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      toast({ title: 'Could not open sharing', description: 'Use Copy link to paste the address instead.', variant: 'destructive' });
    }
  }
  return (
    <>
      <DropdownMenuItem onSelect={() => void copyText(recordUrl(), 'Link copied')}>
        <Link2 aria-hidden="true" className="mr-2 size-4" /> Copy link
      </DropdownMenuItem>
      {canShare && <DropdownMenuItem onSelect={() => void shareLink()}>
        <Share2 aria-hidden="true" className="mr-2 size-4" /> Share link…
      </DropdownMenuItem>}
    </>
  );
}
