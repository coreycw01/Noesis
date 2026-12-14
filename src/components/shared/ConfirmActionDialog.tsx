"use client";

import React from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { cn } from '@/lib/utils';

interface ConfirmActionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  children?: React.ReactNode;
  returnFocusRef?: React.RefObject<HTMLElement | null>;
  confirmLabel?: string;
  cancelLabel?: string;
  alternateLabel?: string;
  destructive?: boolean;
  onConfirm: () => void | Promise<void>;
  onAlternate?: () => void | Promise<void>;
}

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  returnFocusRef,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  alternateLabel,
  destructive,
  onConfirm,
  onAlternate,
}: ConfirmActionDialogProps) {
  const busy = React.useRef(false);
  const [pending, setPending] = React.useState<'confirm' | 'alternate' | null>(null);
  const [error, setError] = React.useState('');
  React.useEffect(() => { if (open) setError(''); }, [open]);
  const perform = async (kind: 'confirm' | 'alternate', action: () => void | Promise<void>) => {
    if (busy.current) return;
    busy.current = true;
    setPending(kind);
    setError('');
    try {
      await action();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'The action could not be completed. Please try again.');
    } finally {
      busy.current = false;
      setPending(null);
    }
  };
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!busy.current) onOpenChange(next); }}>
      <AlertDialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto overscroll-contain" onCloseAutoFocus={returnFocusRef ? (event) => {
        const target = returnFocusRef.current;
        if (!target?.isConnected || target.matches(':disabled')) return;
        event.preventDefault();
        target.focus();
      } : undefined}>
        <AlertDialogHeader>
          <AlertDialogTitle className="font-headline text-2xl italic">{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        {children}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={Boolean(pending)}>{cancelLabel}</AlertDialogCancel>
          {alternateLabel && onAlternate && (
            <AlertDialogAction
              disabled={Boolean(pending)}
              onClick={(event) => { event.preventDefault(); void perform('alternate', onAlternate); }}
              className="bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              {pending === 'alternate' ? 'Working…' : alternateLabel}
            </AlertDialogAction>
          )}
          <AlertDialogAction
            disabled={Boolean(pending)}
            onClick={(event) => { event.preventDefault(); void perform('confirm', onConfirm); }}
            className={cn(destructive && 'bg-destructive text-destructive-foreground hover:bg-destructive/90')}
          >
            {pending === 'confirm' ? 'Working…' : confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
