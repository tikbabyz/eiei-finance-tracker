'use client';

import React, { useMemo, useState } from 'react';
import {
  Search,
  Edit2,
  Trash2,
  ArrowUpDown,
  AlertCircle,
  PlusCircle,
  RotateCcw,
  ChevronDown,
  BookOpen,
  SlidersHorizontal,
} from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { AnalyticsEngine } from '../../services/analytics/AnalyticsEngine';
import { TimeFilterPeriod } from '../../types/analytics';
import { Transaction } from '../../types/transaction';
import { Category } from '../../types/category';
import { AccountBook, DEFAULT_BOOK_ID } from '../../types/book';
import { maskCurrency } from '../../utils/calculatorUtils';
import { CategoryIcon, getCategoryEmoji } from '../ui/CategoryIcon';
import { Button } from '../ui/Button';
import { DateInput } from '../ui/DateInput';
import { ConfirmDeleteModal } from './ConfirmDeleteModal';
import { getTodayDateString, round2 } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

type SortMode = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

const PAGE_SIZE = 30;

const PERIOD_IDS: TimeFilterPeriod[] = [
  'this_month',
  'this_week',
  'today',
  'this_year',
  'all',
  'custom',
];

const SORT_IDS: SortMode[] = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc'];

function formatThb(val: number): string {
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(val);
}

interface DateGroup {
  date: string;
  label: string;
  subLabel: string | null;
  dailyNet: number;
  items: Transaction[];
}

export const TransactionTable: React.FC = () => {
  const {
    bookScopedTransactions,
    categories,
    books,
    activeBookId,
    isPrivacyMode,
    filter,
    setFilter,
    deleteTransaction,
    openQuickAdd,
  } = useFinance();
  const { bi, tCat, tBook, formatDate, formatRelativeDate, locale } = useTranslation();

  const periodOptions = useMemo<Array<{ id: TimeFilterPeriod; label: string }>>(
    () => [
      { id: 'this_month', label: bi('เดือนนี้', 'This Month') },
      { id: 'this_week', label: bi('สัปดาห์นี้', 'This Week') },
      { id: 'today', label: bi('วันนี้', 'Today') },
      { id: 'this_year', label: bi('ปีนี้', 'This Year') },
      { id: 'all', label: bi('ทั้งหมด', 'All Time') },
      { id: 'custom', label: bi('กำหนดเอง', 'Custom') },
    ],
    [bi]
  );

  const sortOptions = useMemo<Array<{ id: SortMode; label: string }>>(
    () => [
      { id: 'date_desc', label: bi('ล่าสุดก่อน', 'Newest') },
      { id: 'date_asc', label: bi('เก่าสุดก่อน', 'Oldest') },
      { id: 'amount_desc', label: bi('ยอดมาก→น้อย', 'High → Low') },
      { id: 'amount_asc', label: bi('ยอดน้อย→มาก', 'Low → High') },
    ],
    [bi]
  );

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);
  const [showMoreFilters, setShowMoreFilters] = useState<boolean>(false);

  // Modal state
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const activeType = filter.type || 'all';
  const todayStr = getTodayDateString();
  const showBookBadge = activeBookId === 'all' && books.length > 1;

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((cat) => map.set(cat.id, cat));
    return map;
  }, [categories]);

  const bookMap = useMemo(() => {
    const map = new Map<string, AccountBook>();
    books.forEach((book) => map.set(book.id, book));
    return map;
  }, [books]);

  // Filter category dropdown by selected type
  const availableCategories = useMemo(() => {
    if (activeType === 'all') return categories;
    return categories.filter((c) => c.type === activeType);
  }, [categories, activeType]);

  const effectiveCategoryId = useMemo(() => {
    if (selectedCategoryId === 'all') return 'all';
    return availableCategories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : 'all';
  }, [selectedCategoryId, availableCategories]);

  // Combined filtering via AnalyticsEngine (comma-aware numeric & text search!)
  const displayedTransactions = useMemo(() => {
    const filtered = AnalyticsEngine.filterTransactions(
      bookScopedTransactions,
      {
        period: filter.period,
        startDate: filter.startDate,
        endDate: filter.endDate,
        type: activeType,
        categoryId: effectiveCategoryId,
        searchQuery: searchTerm,
      },
      categories
    );

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortMode === 'amount_desc') {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return b.date.localeCompare(a.date);
      }
      if (sortMode === 'amount_asc') {
        if (a.amount !== b.amount) return a.amount - b.amount;
        return b.date.localeCompare(a.date);
      }
      const dateCmp = a.date.localeCompare(b.date);
      if (dateCmp !== 0) {
        return sortMode === 'date_desc' ? -dateCmp : dateCmp;
      }
      return sortMode === 'date_desc'
        ? b.createdAt.localeCompare(a.createdAt)
        : a.createdAt.localeCompare(b.createdAt);
    });

    return sorted;
  }, [
    bookScopedTransactions,
    filter,
    activeType,
    effectiveCategoryId,
    searchTerm,
    categories,
    sortMode,
  ]);

  // Live filtered subtotal strip
  const filteredSummary = useMemo(
    () => AnalyticsEngine.calculateSummary(displayedTransactions),
    [displayedTransactions]
  );

  const visibleTransactions = useMemo(
    () => displayedTransactions.slice(0, visibleLimit),
    [displayedTransactions, visibleLimit]
  );

  const hasMore = displayedTransactions.length > visibleTransactions.length;
  const remainingCount = displayedTransactions.length - visibleTransactions.length;

  const isDateGrouped = sortMode === 'date_desc' || sortMode === 'date_asc';

  const dateGroups = useMemo<DateGroup[]>(() => {
    if (!isDateGrouped) return [];
    const groupMap = new Map<string, Transaction[]>();
    for (const tx of visibleTransactions) {
      const bucket = groupMap.get(tx.date);
      if (bucket) {
        bucket.push(tx);
      } else {
        groupMap.set(tx.date, [tx]);
      }
    }

    const groups: DateGroup[] = [];
    groupMap.forEach((items, date) => {
      const relativeLabel = formatRelativeDate(date, todayStr);
      const fullLabel = formatDate(date);
      const dailyNet = round2(
        items.reduce((sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount), 0)
      );
      groups.push({
        date,
        label: relativeLabel,
        subLabel: relativeLabel !== fullLabel ? fullLabel : null,
        dailyNet,
        items,
      });
    });

    return groups;
  }, [isDateGrouped, visibleTransactions, todayStr, formatRelativeDate, formatDate]);

  const hasActiveFilters =
    searchTerm.trim().length > 0 ||
    effectiveCategoryId !== 'all' ||
    activeType !== 'all' ||
    filter.period !== 'all';

  const handleResetFilters = () => {
    SoundSynthesizer.playClickSound();
    setSearchTerm('');
    setSelectedCategoryId('all');
    setVisibleLimit(PAGE_SIZE);
    setFilter({ period: 'all', type: 'all', startDate: undefined, endDate: undefined });
  };

  const handleCycleSort = () => {
    SoundSynthesizer.playClickSound();
    const idx = SORT_IDS.indexOf(sortMode);
    const next = SORT_IDS[(idx + 1) % SORT_IDS.length];
    setSortMode(next);
  };

  const handleDeleteConfirm = async () => {
    if (!deletingTx) return;
    setIsDeleting(true);
    try {
      await deleteTransaction(deletingTx.id);
      setDeletingTx(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const currentSortLabel =
    sortOptions.find((opt) => opt.id === sortMode)?.label ?? bi('วันที่: ล่าสุดก่อน', 'Date: Newest');

  const renderTransactionRow = (tx: Transaction, showInlineDate: boolean) => {
    const cat = categoryMap.get(tx.categoryId);
    const isIncome = tx.type === 'income';
    const catColor = cat?.color || 'var(--text-muted)';
    const catName = tCat(cat);
    const displayTitle = tx.description.trim() || catName;
    const book = showBookBadge ? bookMap.get(tx.bookId ?? DEFAULT_BOOK_ID) : undefined;
    const formattedAmount = maskCurrency(
      `${isIncome ? '+' : '-'}${formatThb(tx.amount)}`,
      isPrivacyMode
    );

    return (
      <div key={tx.id} data-testid={`tx-row-${tx.id}`} className="tt-tx-row">
        {/* Main Row: Category Icon + Info (Left) & Amount (Right) */}
        <div className="tt-tx-row-main">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.72rem', minWidth: 0, flex: 1 }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              minWidth: '40px',
              borderRadius: '11px',
              backgroundColor: `color-mix(in srgb, ${catColor} 14%, transparent)`,
              border: `1px solid color-mix(in srgb, ${catColor} 28%, transparent)`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <CategoryIcon icon={cat?.icon || ''} size={19} color={catColor} />
          </div>

          <div style={{ minWidth: 0, flex: 1 }}>
            <div
              style={{
                fontSize: '0.9rem',
                fontWeight: 600,
                color: 'var(--text-primary)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
              title={displayTitle}
            >
              {displayTitle}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.45rem',
                flexWrap: 'wrap',
                marginTop: '0.15rem',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.25rem',
                  color: catColor,
                  fontWeight: 500,
                }}
              >
                {catName}
              </span>
              {tx.transferKind === 'book_transfer' && (
                <span
                  data-testid={`tx-transfer-badge-${tx.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    padding: '0.06rem 0.42rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    backgroundColor: 'var(--color-info-bg)',
                    border: '1px solid var(--color-info-border)',
                    color: 'var(--color-info)',
                  }}
                >
                  ⇄ {bi('โอนสมุด', 'Transfer')}
                </span>
              )}
              {(tx.transferKind === 'savings_deposit' || tx.transferKind === 'savings_withdraw') && (
                <span
                  data-testid={`tx-savings-badge-${tx.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.2rem',
                    padding: '0.06rem 0.42rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    backgroundColor: 'var(--color-income-bg)',
                    border: '1px solid var(--color-income-border)',
                    color: 'var(--color-income)',
                  }}
                >
                  {tx.transferKind === 'savings_deposit'
                    ? bi('ออมเงิน', 'Savings')
                    : bi('ถอนออม', 'From Savings')}
                </span>
              )}
              {book && (
                <span
                  data-testid={`tx-book-badge-${tx.id}`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.22rem',
                    padding: '0.06rem 0.44rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.69rem',
                    fontWeight: 500,
                    backgroundColor: `color-mix(in srgb, ${book.color} 13%, transparent)`,
                    border: `1px solid color-mix(in srgb, ${book.color} 28%, transparent)`,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {book.icon === 'BookOpen' ? (
                    <BookOpen size={10} color={book.color} aria-hidden="true" />
                  ) : (
                    <CategoryIcon icon={book.icon} size={10} color={book.color} />
                  )}
                  <span>{tBook(book)}</span>
                </span>
              )}
              {showInlineDate && (
                <>
                  <span>•</span>
                  <span>{formatRelativeDate(tx.date, todayStr)}</span>
                </>
              )}
            </div>
          </div>
          </div>

          {/* Amount */}
          <div
            className="stat-number"
            style={{
              fontSize: '0.96rem',
              fontWeight: 700,
              color: isIncome ? 'var(--color-income)' : 'var(--color-expense)',
              whiteSpace: 'nowrap',
              textAlign: 'right',
              flexShrink: 0,
            }}
          >
            {formattedAmount}
          </div>
        </div>

        {/* Separated Touch-Friendly Actions (Prevents accidental delete on mobile) */}
        <div className="tt-tx-row-actions">
          <button
            type="button"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              openQuickAdd({ editTransaction: tx });
            }}
            aria-label={bi(`แก้ไขรายการ ${displayTitle}`, `Edit ${displayTitle}`)}
            title={bi('แก้ไขรายการ', 'Edit transaction')}
            style={{
              minWidth: '40px',
              height: '38px',
              padding: '0 0.65rem',
              borderRadius: '10px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.32rem',
              fontSize: '0.76rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <Edit2 size={14} aria-hidden="true" />
            <span>{bi('แก้ไข', 'Edit')}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setDeletingTx(tx);
            }}
            aria-label={bi(`ลบรายการ ${displayTitle}`, `Delete ${displayTitle}`)}
            title={bi('ลบรายการ', 'Delete transaction')}
            style={{
              minWidth: '40px',
              height: '38px',
              padding: '0 0.65rem',
              borderRadius: '10px',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.32rem',
              fontSize: '0.76rem',
              fontWeight: 600,
              color: 'var(--color-expense)',
              backgroundColor: 'var(--color-expense-bg)',
              border: '1px solid var(--color-expense-border)',
            }}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>{bi('ลบ', 'Delete')}</span>
          </button>
        </div>
      </div>
    );
  };

  const hasExtraFilterActive = effectiveCategoryId !== 'all' || sortMode !== 'date_desc';

  return (
    <div className="fintech-card" style={{ padding: '0.95rem 1rem' }}>
      {/* Compact 2-Row Mobile / 1-Row Desktop Filter Bar */}
      <div className="tt-tx-filter-bar">
        {/* Row 1: Search + Period */}
        <div className="tt-tx-filter-row">
          <div style={{ position: 'relative', flex: '1 1 160px', minWidth: 0 }}>
            <Search
              size={15}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '0.7rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)',
                pointerEvents: 'none',
              }}
            />
            <input
              type="text"
              aria-label={bi('ค้นหารายการ หมวดหมู่ หรือจำนวนเงิน', 'Search transactions, categories, or amounts')}
              placeholder={bi('ค้นหารายการ, ยอดเงิน...', 'Search notes, amounts...')}
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              className="input-field"
              style={{
                paddingLeft: '2.1rem',
                paddingRight: '0.65rem',
                fontSize: '0.84rem',
                height: '38px',
                paddingTop: '0',
                paddingBottom: '0',
              }}
            />
          </div>

          <select
            aria-label={bi('เลือกช่วงเวลา', 'Select time period')}
            value={filter.period}
            onChange={(e) => {
              SoundSynthesizer.playClickSound();
              setVisibleLimit(PAGE_SIZE);
              setFilter((prev) => ({
                ...prev,
                period: e.target.value as TimeFilterPeriod,
              }));
            }}
            className="form-select"
            style={{
              width: 'auto',
              minWidth: '104px',
              height: '38px',
              fontSize: '0.8rem',
              padding: '0 1.8rem 0 0.65rem',
              flexShrink: 0,
            }}
          >
            {PERIOD_IDS.map((pid) => {
              const p = periodOptions.find((item) => item.id === pid);
              return (
                <option key={pid} value={pid}>
                  {p?.label ?? pid}
                </option>
              );
            })}
          </select>
        </div>

        {/* Row 2: Type Segmented Tabs + Mobile Filter Toggle */}
        <div className="tt-tx-filter-row is-type-row">
          <div
            role="group"
            aria-label={bi('กรองตามประเภท', 'Filter by type')}
            className="sub-tabs"
            style={{
              padding: '0.18rem',
              flex: '1 1 auto',
              display: 'grid',
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            }}
          >
            {(
              [
                { id: 'all', label: bi('ทั้งหมด', 'All') },
                { id: 'income', label: bi('รายรับ', 'Income') },
                { id: 'expense', label: bi('รายจ่าย', 'Expense') },
              ] as const
            ).map((t) => {
              const isActive = activeType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setVisibleLimit(PAGE_SIZE);
                    setFilter((prev) => ({ ...prev, type: t.id }));
                  }}
                  className={`sub-tab-btn ${isActive ? 'active' : ''}`}
                  style={{
                    padding: '0.32rem 0.55rem',
                    minHeight: '32px',
                    fontSize: '0.79rem',
                    justifyContent: 'center',
                    color:
                      isActive && t.id === 'income'
                        ? 'var(--color-income)'
                        : isActive && t.id === 'expense'
                          ? 'var(--color-expense)'
                          : undefined,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className={`tt-tx-filter-toggle-btn ${showMoreFilters || hasExtraFilterActive ? 'is-active' : ''}`}
            aria-expanded={showMoreFilters}
            aria-label={bi('ตัวกรองเพิ่มเติม', 'More filters')}
            onClick={() => {
              SoundSynthesizer.playClickSound();
              setShowMoreFilters((prev) => !prev);
            }}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>{bi('กรอง', 'Filter')}</span>
            {hasExtraFilterActive && (
              <span
                aria-hidden="true"
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--accent-primary)',
                }}
              />
            )}
          </button>
        </div>

        {/* Collapsible Extra Filters on Mobile (Always visible on Desktop): Category + Sort */}
        <div className={`tt-tx-filter-extra ${showMoreFilters ? '' : 'is-collapsed-mobile'}`}>
          <select
            aria-label={bi('กรองตามหมวดหมู่', 'Filter by category')}
            value={effectiveCategoryId}
            onChange={(e) => {
              SoundSynthesizer.playClickSound();
              setSelectedCategoryId(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            className="form-select"
            style={{
              width: '100%',
              minWidth: '136px',
              height: '38px',
              fontSize: '0.8rem',
              padding: '0 1.8rem 0 0.65rem',
            }}
          >
            <option value="all">
              {activeType === 'income'
                ? bi('ทุกหมวดรายรับ', 'All Income')
                : activeType === 'expense'
                  ? bi('ทุกหมวดรายจ่าย', 'All Expense')
                  : bi('ทุกหมวดหมู่', 'All Categories')}
            </option>
            {availableCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryEmoji(c.icon)} {tCat(c)}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleCycleSort}
            aria-label={bi(`เปลี่ยนการเรียงลำดับ ปัจจุบัน: ${currentSortLabel}`, `Change sort order, current: ${currentSortLabel}`)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.32rem',
              height: '38px',
              padding: '0 0.7rem',
              borderRadius: '10px',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-color)',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            <ArrowUpDown size={13} aria-hidden="true" />
            <span>{currentSortLabel}</span>
          </button>
        </div>
      </div>

      {/* Custom Date Inputs when Period = custom */}
      {filter.period === 'custom' && (
        <div
          className="animate-fade-in"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.6rem',
            padding: '0.65rem 0.85rem',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-surface-2)',
            marginBottom: '0.9rem',
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span>{bi('ตั้งแต่', 'From')}</span>
            <DateInput
              ariaLabel={bi('วันที่เริ่มต้น', 'Start date')}
              value={filter.startDate || ''}
              onChange={(iso) =>
                setFilter((prev) => ({ ...prev, startDate: iso || undefined }))
              }
              compact
              clearable
            />
          </div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              fontSize: '0.8rem',
              color: 'var(--text-secondary)',
            }}
          >
            <span>{bi('ถึง', 'To')}</span>
            <DateInput
              ariaLabel={bi('วันที่สิ้นสุด', 'End date')}
              value={filter.endDate || ''}
              onChange={(iso) =>
                setFilter((prev) => ({ ...prev, endDate: iso || undefined }))
              }
              compact
              clearable
            />
          </div>
        </div>
      )}

      {/* Live Filtered Subtotal Strip */}
      <div
        data-testid="filtered-subtotal-strip"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '0.6rem',
          padding: '0.65rem 0.78rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
          marginBottom: '1rem',
          fontSize: '0.8rem',
        }}
      >
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          <strong className="stat-number" style={{ color: 'var(--text-primary)' }}>
            {filteredSummary.transactionCount.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}
          </strong>{' '}
          {bi('รายการที่แสดง', 'shown')}
        </span>

        <div className="tt-tx-subtotal-grid">
          <span className="tt-tx-subtotal-cell">
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{bi('รายรับ', 'Income')}</span>
            <strong className="stat-number" style={{ fontSize: '0.82rem', color: 'var(--color-income)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {maskCurrency(`+${formatThb(filteredSummary.totalIncome)}`, isPrivacyMode)}
            </strong>
          </span>
          <span className="tt-tx-subtotal-cell">
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{bi('รายจ่าย', 'Expense')}</span>
            <strong className="stat-number" style={{ fontSize: '0.82rem', color: 'var(--color-expense)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {maskCurrency(`-${formatThb(filteredSummary.totalExpense)}`, isPrivacyMode)}
            </strong>
          </span>
          <span className="tt-tx-subtotal-cell">
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{bi('สุทธิ', 'Net')}</span>
            <strong
              className="stat-number"
              style={{
                fontSize: '0.82rem',
                color:
                  filteredSummary.netBalance >= 0 ? 'var(--color-primary)' : 'var(--color-expense)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {maskCurrency(
                `${filteredSummary.netBalance >= 0 ? '+' : ''}${formatThb(filteredSummary.netBalance)}`,
                isPrivacyMode
              )}
            </strong>
          </span>
        </div>
      </div>

      {/* Transactions Content */}
      {displayedTransactions.length === 0 ? (
        <div
          style={{
            minHeight: '180px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            color: 'var(--text-muted)',
            padding: '1.75rem 1rem',
            textAlign: 'center',
          }}
        >
          <AlertCircle size={32} strokeWidth={1.5} aria-hidden="true" />
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>
            {bookScopedTransactions.length === 0
              ? bi('ยังไม่มีรายการ', 'No transactions yet')
              : bi('ไม่พบรายการที่ค้นหา', 'No matching transactions')}
          </p>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.6rem',
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            {hasActiveFilters && bookScopedTransactions.length > 0 && (
              <Button
                variant="secondary"
                size="sm"
                icon={<RotateCcw size={14} aria-hidden="true" />}
                onClick={handleResetFilters}
              >
                {bi('ล้างตัวกรอง', 'Clear Filters')}
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle size={15} aria-hidden="true" />}
              onClick={() => openQuickAdd()}
            >
              {bi('บันทึกรายการ', 'Add Transaction')}
            </Button>
          </div>
        </div>
      ) : isDateGrouped ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {dateGroups.map((group) => (
            <section key={group.date} aria-label={bi(`รายการวันที่ ${group.label}`, `Transactions on ${group.label}`)}>
              {/* Date Group Header */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.5rem',
                  padding: '0.2rem 0.25rem 0.5rem 0.25rem',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.45rem' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {group.label}
                  </span>
                  {group.subLabel && (
                    <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                      {group.subLabel}
                    </span>
                  )}
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    ({group.items.length})
                  </span>
                </div>

                <span
                  className="stat-number"
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    color: group.dailyNet >= 0 ? 'var(--color-income)' : 'var(--color-expense)',
                  }}
                >
                  {bi('สุทธิวัน', 'Daily net')}{' '}
                  {maskCurrency(
                    `${group.dailyNet >= 0 ? '+' : ''}${formatThb(group.dailyNet)}`,
                    isPrivacyMode
                  )}
                </span>
              </div>

              {/* Group Rows */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                {group.items.map((tx) => renderTransactionRow(tx, false))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          {visibleTransactions.map((tx) => renderTransactionRow(tx, true))}
        </div>
      )}

      {/* Pagination Footer */}
      {displayedTransactions.length > 0 && (
        <div
          style={{
            marginTop: '1.25rem',
            paddingTop: '0.9rem',
            borderTop: '1px solid var(--border-subtle)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.75rem',
          }}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {bi(
              `แสดง ${visibleTransactions.length.toLocaleString('th-TH')} จาก ${displayedTransactions.length.toLocaleString('th-TH')} รายการ`,
              `Showing ${visibleTransactions.length.toLocaleString('en-US')} of ${displayedTransactions.length.toLocaleString('en-US')} items`
            )}
          </span>

          {hasMore && (
            <Button
              variant="secondary"
              size="sm"
              icon={<ChevronDown size={15} aria-hidden="true" />}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setVisibleLimit((prev) => prev + PAGE_SIZE);
              }}
            >
              {bi(
                `โหลดเพิ่มอีก ${Math.min(PAGE_SIZE, remainingCount)} รายการ`,
                `Load ${Math.min(PAGE_SIZE, remainingCount)} more`
              )}
            </Button>
          )}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmDeleteModal
        isOpen={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteConfirm}
        transaction={deletingTx}
        category={deletingTx ? categoryMap.get(deletingTx.categoryId) : undefined}
        isLoading={isDeleting}
      />
    </div>
  );
};

export default TransactionTable;
