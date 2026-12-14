'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import type { NoesisView } from '@/lib/noesis-routes';

/** Open an existing editor once, including when Create is used on its own index. */
export function useCreateRequest(view: NoesisView, open: () => void) {
  const request = useSearchParams().get('create');
  useEffect(() => {
    if (request !== view) return;
    const url = new URL(window.location.href);
    if (url.searchParams.get('create') !== view) return;
    url.searchParams.delete('create');
    window.history.replaceState({ noesisPath: url.pathname }, '', url.pathname + url.search + url.hash);
    open();
  }, [request, view, open]);
}
