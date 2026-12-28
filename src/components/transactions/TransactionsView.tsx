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
  const activeBook = books.find((b) => b.id === activeBookId);
  const countStr = bookScopedTransactions.length.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH');

  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
      {/* Compact Transactions Action Header */}
      <div
        className="fintech-card"
        style={{
          padding: '1.1rem 1.4rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.9rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.9rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '14px',
                backgroundColor: 'var(--accent-primary-soft)',
                border: '1.5px solid var(--accent-primary-border)',
                color: 'var(--accent-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <ArrowLeftRight size={20} aria-hidden="true" />
            </div>
            <div>
              <h2 style={{ fontSize: '1.08rem', fontWeight: 700, margin: 0 }}>
                {bi('ประวัติรายการธุรกรรม', 'Transaction History')}
              </h2>
              <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
                {activeBookId === 'all'
                  ? bi(`รวมทุกสมุด ${countStr} รายการ`, `All Books · ${countStr} items`)
                  : bi(`${tBook(activeBook)} ${countStr} รายการ`, `${tBook(activeBook)} · ${countStr} items`)}
                {bi(' • กดปุ่ม N เพื่อบันทึกด่วนได้ทุกหน้า', ' • Press N for quick add anywhere')}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Repeat size={15} color="var(--color-primary)" aria-hidden="true" />}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setActiveTab('advisor');
              }}
            >
              {bi('จัดการรายการประจำ', 'Recurring')}
              {activeRecurringCount > 0 ? ` (${activeRecurringCount})` : ''}
            </Button>
            <Button
              variant="primary"
              size="md"
              icon={<PlusCircle size={17} aria-hidden="true" />}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                openQuickAdd();
              }}
              data-testid="transactions-quick-add-btn"
            >
              {bi('บันทึกรายการด่วน', 'Quick Add')}
            </Button>
          </div>
        </div>

        {/* Account Book Switcher Strip */}
        <div
          role="group"
          aria-label={bi('สลับสมุดบัญชี', 'Switch account book')}
          data-testid="transactions-book-switcher"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            overflowX: 'auto',
            paddingTop: '0.7rem',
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
              gap: '0.38rem',
              padding: '0.36rem 0.78rem',
              borderRadius: 'var(--radius-pill)',
              fontSize: '0.8rem',
              fontWeight: activeBookId === 'all' ? 600 : 500,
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
                  gap: '0.38rem',
                  padding: '0.36rem 0.78rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.8rem',
                  fontWeight: isActive ? 600 : 500,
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
