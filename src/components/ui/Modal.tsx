'use client';

import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

// ============================================================================
// Module-level Modal Stack Store (z-index layering, Escape top-only, body lock)
// ============================================================================
let modalStack: string[] = [];
let savedBodyOverflow: string | null = null;
const stackListeners = new Set<() => void>();

function emitStackChange() {
  stackListeners.forEach((listener) => listener());
}

function subscribeModalStack(listener: () => void) {
  stackListeners.add(listener);
  return () => {
    stackListeners.delete(listener);
  };
}

function pushModal(id: string) {
  if (modalStack.includes(id)) return;
  if (modalStack.length === 0 && typeof document !== 'undefined') {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  modalStack = [...modalStack, id];
  emitStackChange();
}

function popModal(id: string) {
  if (!modalStack.includes(id)) return;
  modalStack = modalStack.filter((item) => item !== id);
  if (modalStack.length === 0 && typeof document !== 'undefined') {
    document.body.style.overflow = savedBodyOverflow ?? '';
    savedBodyOverflow = null;
  }
  emitStackChange();
}

function isTopModal(id: string): boolean {
  return modalStack.length > 0 && modalStack[modalStack.length - 1] === id;
}

function getModalStackIndex(id: string): number {
  const index = modalStack.indexOf(id);
  return index >= 0 ? index : modalStack.length;
}

/**
 * Returns true if at least one Modal is currently mounted and open.
 */
export function hasOpenModal(): boolean {
  return modalStack.length > 0;
}

const emptySubscribe = () => () => {};

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
  'data-testid'?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  maxWidth = '520px',
  'data-testid': testId,
}) => {
  const modalId = useId();
  const titleId = `${modalId}-title`;
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const stackIndex = useSyncExternalStore(
    subscribeModalStack,
    () => getModalStackIndex(modalId),
    () => 0
  );

  useEffect(() => {
    if (!isOpen) return;

    const previousFocused =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    pushModal(modalId);

    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }

    // Move focus into the dialog unless a descendant (e.g., autoFocus input) already holds focus
    const rafId = window.requestAnimationFrame(() => {
      const dialogEl = dialogRef.current;
      if (dialogEl && !dialogEl.contains(document.activeElement)) {
        dialogEl.focus({ preventScroll: true });
      }
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(modalId)) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', handleKeyDown);
      popModal(modalId);

      if (previousFocused && previousFocused.isConnected) {
        previousFocused.focus({ preventScroll: true });
      }
    };
  }, [isOpen, modalId]);

  if (!isOpen || !isClient || typeof document === 'undefined') {
    return null;
  }

  const zIndex = 1000 + stackIndex * 10;

  return createPortal(
    <div
      data-testid={testId}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        padding: '1.5rem 1rem',
        overflowY: 'auto',
        backgroundColor: 'var(--bg-overlay)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && isTopModal(modalId)) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="fintech-card animate-scale-in"
        style={{
          width: '100%',
          maxWidth,
          margin: 'auto',
          backgroundColor: 'var(--bg-card)',
          borderRadius: 'var(--radius-xl)',
          border: '1.5px solid var(--border-color)',
          boxShadow: 'var(--shadow-xl)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          maxHeight: 'calc(100vh - 3rem)',
          minHeight: 0,
          outline: 'none',
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            padding: '1.15rem 1.4rem',
            borderBottom: '1.5px dashed var(--border-color)',
            flexShrink: 0,
          }}
        >
          <div
            id={titleId}
            style={{
              fontSize: '1.0625rem',
              fontWeight: 600,
              color: 'var(--text-primary)',
              lineHeight: 1.35,
            }}
          >
            {title}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="icon-btn-ghost"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div
          ref={bodyRef}
          style={{
            padding: '1.25rem 1.375rem',
            overflowY: 'auto',
            flex: '1 1 auto',
            minHeight: 0,
          }}
        >
          {children}
        </div>

        {/* Modal Footer */}
        {footer && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              gap: '0.625rem',
              padding: '0.95rem 1.4rem',
              borderTop: '1.5px solid var(--border-subtle)',
              backgroundColor: 'var(--bg-surface-2)',
              flexShrink: 0,
            }}
          >
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

export default Modal;
