'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  sheet?: boolean;
  busy?: boolean;
  restoreFocus?: HTMLElement | null;
}

export function Modal({ isOpen, onClose, title, children, size = 'md', sheet = false, busy = false, restoreFocus }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!isOpen || !dialog) return;
    const previousFocus = restoreFocus ?? document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    (dialog.querySelector<HTMLElement>('[data-dialog-focus]') ?? document.getElementById(titleId))?.focus();
    document.body.style.overflow = 'hidden';
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, [isOpen, titleId, restoreFocus]);

  const sizes = { sm: 'max-w-md', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return (
    <dialog ref={ref} aria-labelledby={titleId} aria-busy={busy}
      className={`ledger-dialog w-[calc(100%-2rem)] ${sizes[size]} max-h-[92dvh] overflow-auto rounded-xl border border-line bg-surface text-ink ${sheet ? 'max-sm:bottom-0 max-sm:top-auto max-sm:my-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none' : ''}`}
      onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
      {isOpen && <>
        <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-2 sm:px-6">
          <h2 id={titleId} tabIndex={-1} className="text-2xl font-bold">{title}</h2>
          <button type="button" className="grid h-11 w-11 shrink-0 place-items-center rounded-lg hover:bg-sage" aria-label="Tutup" disabled={busy} onClick={onClose}><X size={20} aria-hidden /></button>
        </header>
        <div className="p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">{children}</div>
      </>}
    </dialog>
  );
}
