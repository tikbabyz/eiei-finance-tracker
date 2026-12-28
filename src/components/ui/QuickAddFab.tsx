'use client';

import React, { useEffect } from 'react';
import { Plus } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { hasOpenModal } from './Modal';

export interface QuickAddFabProps {
  onClick?: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tagName = target.tagName;
  if (tagName === 'INPUT' || tagName === 'TEXTAREA' || tagName === 'SELECT') {
    return true;
  }
  if (target.isContentEditable) {
    return true;
  }
  return Boolean(target.closest('[contenteditable="true"]'));
}

export const QuickAddFab: React.FC<QuickAddFabProps> = ({ onClick }) => {
  const { isMounted, openQuickAdd, isQuickAddOpen, authStatus } = useFinance();
  const { bi } = useTranslation();

  const isLocked = authStatus.loading || (authStatus.authRequired && !authStatus.authenticated);

  useEffect(() => {
    if (!isMounted || isLocked) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.toLowerCase() !== 'n') return;

      if (isEditableElement(e.target) || isEditableElement(document.activeElement)) {
        return;
      }

      if (isQuickAddOpen || hasOpenModal()) {
        return;
      }

      e.preventDefault();
      SoundSynthesizer.playClickSound();
      if (onClick) {
        onClick();
      } else {
        openQuickAdd();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMounted, isLocked, isQuickAddOpen, openQuickAdd, onClick]);

  if (!isMounted || isLocked) {
    return null;
  }

  const handleClick = () => {
    SoundSynthesizer.playClickSound();
    if (onClick) {
      onClick();
    } else {
      openQuickAdd();
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="fab-quick-add"
      aria-label={bi('บันทึกรายการด่วน', 'Quick add transaction')}
      title={bi('บันทึกรายการด่วน (กด N)', 'Quick add transaction (Press N)')}
      data-testid="quick-add-fab"
    >
      <Plus size={20} strokeWidth={2.4} aria-hidden="true" />
      <span>{bi('บันทึกด่วน', 'Quick Add')}</span>
    </button>
  );
};

export default QuickAddFab;
