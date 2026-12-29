'use client';

import React from 'react';
import { PlusCircle, Repeat, ArrowLeftRight, BookOpen, Layers } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AccountBook } from '../../types/book';
import { Button } from '../ui/Button';
import { CategoryIcon } from '../ui/CategoryIcon';
import { TransactionTable } from './TransactionTable';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

function renderBookPillIcon(book: AccountBook, size = 14) {
  if (book.icon === 'BookOpen') {
    return <BookOpen size={size} color={book.color} aria-hidden="true" />;
  }
  return <CategoryIcon icon={book.icon} size={size} color={book.color} />;
}

export const TransactionsView: React.FC = () => {
  const {
    openQuickAdd,
    setActiveTab,
    recurringTransactions,
    bookScopedTransactions,
    books,
    activeBookId,
    setActiveBookId,
  } = useFinance();
  const { bi, tBook, locale } = useTranslation();

  const activeRecurringCount = recurringTransactions.filter((r) => r.isActive).length;
  const countStr = bookScopedTransactions.length.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH');

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      {/* Ultra-Compact 2-Row Transactions Header */}
      <div
        className="fintech-card"
        style={{
          padding: '0.72rem 0.95rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.6rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.5rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0 }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '10px',
                backgroundColor: 'var(--accent-primary-soft)',
                border: '1.5px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ArrowLeftRight size={16} aria-hidden="true" />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.38rem', minWidth: 0 }}>
              <h2
                style={{
                  fontSize: '0.98rem',
                  fontWeight: 700,
                  margin: 0,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {bi('ธุรกรรม', 'Transactions')}
              </h2>
              <span
                className="stat-number"
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  padding: '0.08rem 0.46rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--surface-2)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-secondary)',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {countStr}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexShrink: 0 }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Repeat size={13} color="var(--color-primary)" aria-hidden="true" />}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTab('advisor');
              }}
            >
              {bi('รายการประจำ', 'Recurring')}
              {activeRecurringCount > 0 ? ` (${activeRecurringCount})` : ''}
            </Button>
            <span className="hide-mobile">
              <Button
                variant="primary"
                size="sm"
                icon={<PlusCircle size={15} aria-hidden="true" />}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  openQuickAdd();
                }}
                data-testid="transactions-quick-add-btn"
              >
                {bi('บันทึกรายการด่วน', 'Quick Add')}
              </Button>
            </span>
          </div>
        </div>

        {/* Account Book Switcher Strip */}
        <div
          role="group"
          aria-label={bi('สลับสมุดบัญชี', 'Switch account book')}
          data-testid="transactions-book-switcher"
          className="no-scrollbar"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            overflowX: 'auto',
            paddingTop: '0.52rem',
            borderTop: '1px dashed var(--border-subtle)',
          }}
        >
          <button
            type="button"
            aria-pressed={activeBookId === 'all'}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setActiveBookId('all');
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.36rem',
              padding: '0.38rem 0.78rem',
              minHeight: '36px',
              borderRadius: 'var(--radius-pill)',
              fontSize: '0.79rem',
              fontWeight: activeBookId === 'all' ? 700 : 500,
              whiteSpace: 'nowrap',
              flexShrink: 0,
              backgroundColor:
                activeBookId === 'all' ? 'var(--accent-primary-soft)' : 'var(--bg-surface-2)',
              border:
                activeBookId === 'all'
                  ? '1.5px solid var(--accent-primary)'
                  : '1px solid var(--border-subtle)',
              color:
                activeBookId === 'all' ? 'var(--accent-primary)' : 'var(--text-secondary)',
              transition: 'border-color 0.14s ease, background-color 0.14s ease',
            }}
          >
            <Layers size={14} aria-hidden="true" />
            <span>{bi('รวมทุกสมุด', 'All Books')}</span>
          </button>

          {books.map((book) => {
            const isActive = activeBookId === book.id;
            return (
              <button
                key={book.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setActiveBookId(book.id);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.36rem',
                  padding: '0.38rem 0.78rem',
                  minHeight: '36px',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.79rem',
                  fontWeight: isActive ? 700 : 500,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  backgroundColor: isActive
                    ? `color-mix(in srgb, ${book.color} 16%, transparent)`
                    : 'var(--bg-surface-2)',
                  border: isActive
                    ? `1.5px solid ${book.color}`
                    : '1px solid var(--border-subtle)',
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'border-color 0.14s ease, background-color 0.14s ease',
                }}
              >
                {renderBookPillIcon(book, 14)}
                <span>{tBook(book)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Unified Filtered Transaction Table & List */}
      <TransactionTable />
    </div>
  );
};

export default TransactionsView;
