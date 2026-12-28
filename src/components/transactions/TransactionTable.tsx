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
import {
  formatRelativeThaiDate,
  formatThaiDateAD,
  getTodayDateString,
  round2,
} from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

type SortMode = 'date_desc' | 'date_asc' | 'amount_desc' | 'amount_asc';

const PAGE_SIZE = 30;

const PERIOD_OPTIONS: Array<{ id: TimeFilterPeriod; label: string }> = [
  { id: 'this_month', label: 'เดือนนี้' },
  { id: 'this_week', label: 'สัปดาห์นี้' },
  { id: 'today', label: 'วันนี้' },
  { id: 'this_year', label: 'ปีนี้' },
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'custom', label: 'กำหนดเอง' },
];

const SORT_OPTIONS: Array<{ id: SortMode; label: string }> = [
  { id: 'date_desc', label: 'วันที่: ล่าสุดก่อน' },
  { id: 'date_asc', label: 'วันที่: เก่าสุดก่อน' },
  { id: 'amount_desc', label: 'ยอดเงิน: มาก → น้อย' },
  { id: 'amount_asc', label: 'ยอดเงิน: น้อย → มาก' },
];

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

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date_desc');
  const [visibleLimit, setVisibleLimit] = useState<number>(PAGE_SIZE);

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
      const relativeLabel = formatRelativeThaiDate(date, todayStr);
      const fullLabel = formatThaiDateAD(date);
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
  }, [isDateGrouped, visibleTransactions, todayStr]);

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
    const idx = SORT_OPTIONS.findIndex((opt) => opt.id === sortMode);
    const next = SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length];
    setSortMode(next.id);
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
    SORT_OPTIONS.find((opt) => opt.id === sortMode)?.label ?? 'วันที่: ล่าสุดก่อน';

  const renderTransactionRow = (tx: Transaction, showInlineDate: boolean) => {
    const cat = categoryMap.get(tx.categoryId);
    const isIncome = tx.type === 'income';
    const catColor = cat?.color || 'var(--text-muted)';
    const displayTitle = tx.description.trim() || cat?.name || 'ไม่ระบุหมวดหมู่';
    const book = showBookBadge ? bookMap.get(tx.bookId ?? DEFAULT_BOOK_ID) : undefined;
    const formattedAmount = maskCurrency(
      `${isIncome ? '+' : '-'}${formatThb(tx.amount)}`,
      isPrivacyMode
    );

    return (
      <div
        key={tx.id}
        data-testid={`tx-row-${tx.id}`}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
          padding: '0.7rem 0.85rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-subtle)',
          transition: 'border-color 0.15s ease, background-color 0.15s ease',
        }}
      >
        {/* Left: Category Icon Tile + Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0, flex: 1 }}>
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
                {cat?.name || 'ไม่ระบุหมวดหมู่'}
              </span>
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
                  <span>{book.name}</span>
                </span>
              )}
              {showInlineDate && (
                <>
                  <span>•</span>
                  <span>{formatRelativeThaiDate(tx.date, todayStr)}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Right: Amount + Touch-Friendly Actions */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexShrink: 0 }}>
          <div
            className="stat-number"
            style={{
              fontSize: '0.95rem',
              fontWeight: 700,
              color: isIncome ? 'var(--color-income)' : 'var(--color-expense)',
              whiteSpace: 'nowrap',
              textAlign: 'right',
            }}
          >
            {formattedAmount}
          </div>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
            <button
              type="button"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                openQuickAdd({ editTransaction: tx });
              }}
              aria-label={`แก้ไขรายการ ${displayTitle}`}
              title="แก้ไขรายการ"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--text-secondary)',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px solid transparent',
              }}
            >
              <Edit2 size={15} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setDeletingTx(tx);
              }}
              aria-label={`ลบรายการ ${displayTitle}`}
              title="ลบรายการ"
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--color-expense)',
                backgroundColor: 'var(--color-expense-bg)',
                border: '1px solid transparent',
              }}
            >
              <Trash2 size={15} aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fintech-card" style={{ padding: '1.25rem' }}>
      {/* Unified Filter Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: '0.65rem',
          marginBottom: '0.9rem',
        }}
      >
        {/* Search Input */}
        <div style={{ position: 'relative', flex: '1 1 210px', minWidth: '180px' }}>
          <Search
            size={15}
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '0.75rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="text"
            aria-label="ค้นหารายการ หมวดหมู่ หรือจำนวนเงิน"
            placeholder="ค้นหารายการ, หมวดหมู่, ยอดเงิน..."
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setVisibleLimit(PAGE_SIZE);
            }}
            className="input-field"
            style={{
              paddingLeft: '2.2rem',
              fontSize: '0.85rem',
              paddingTop: '0.5rem',
              paddingBottom: '0.5rem',
            }}
          />
        </div>

        {/* Period Dropdown */}
        <select
          aria-label="เลือกช่วงเวลา"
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
          style={{ width: 'auto', fontSize: '0.83rem', padding: '0.5rem 0.75rem' }}
        >
          {PERIOD_OPTIONS.map((p) => (
            <option key={p.id} value={p.id}>
              ช่วงเวลา: {p.label}
            </option>
          ))}
        </select>

        {/* Type Pills */}
        <div
          role="group"
          aria-label="กรองตามประเภท"
          className="sub-tabs"
          style={{ padding: '0.2rem' }}
        >
          {(
            [
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'income', label: 'รายรับ' },
              { id: 'expense', label: 'รายจ่าย' },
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
                  padding: '0.32rem 0.68rem',
                  fontSize: '0.8rem',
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

        {/* Category Dropdown (filtered by active type) */}
        <select
          aria-label="กรองตามหมวดหมู่"
          value={effectiveCategoryId}
          onChange={(e) => {
            SoundSynthesizer.playClickSound();
            setSelectedCategoryId(e.target.value);
            setVisibleLimit(PAGE_SIZE);
          }}
          className="form-select"
          style={{
            width: 'auto',
            minWidth: '150px',
            fontSize: '0.83rem',
            padding: '0.5rem 0.75rem',
          }}
        >
          <option value="all">
            {activeType === 'income'
              ? 'หมวดรายรับทั้งหมด'
              : activeType === 'expense'
                ? 'หมวดรายจ่ายทั้งหมด'
                : 'หมวดหมู่ทั้งหมด'}
          </option>
          {availableCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {getCategoryEmoji(c.icon)} {c.name}
            </option>
          ))}
        </select>

        {/* Sort Toggle */}
        <button
          type="button"
          onClick={handleCycleSort}
          aria-label={`เปลี่ยนการเรียงลำดับ ปัจจุบัน: ${currentSortLabel}`}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.5rem 0.75rem',
            borderRadius: '10px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-color)',
            fontSize: '0.8rem',
            fontWeight: 500,
            color: 'var(--text-secondary)',
            whiteSpace: 'nowrap',
          }}
        >
          <ArrowUpDown size={14} aria-hidden="true" />
          <span>{currentSortLabel}</span>
        </button>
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
            <span>ตั้งแต่</span>
            <DateInput
              ariaLabel="วันที่เริ่มต้น"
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
            <span>ถึง</span>
            <DateInput
              ariaLabel="วันที่สิ้นสุด"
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
          gap: '0.75rem',
          padding: '0.7rem 0.95rem',
          borderRadius: '12px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
          marginBottom: '1.1rem',
          fontSize: '0.82rem',
        }}
      >
        <span style={{ color: 'var(--text-secondary)', fontWeight: 500 }}>
          ผลลัพธ์ที่กรอง:{' '}
          <strong className="stat-number" style={{ color: 'var(--text-primary)' }}>
            {filteredSummary.transactionCount.toLocaleString('th-TH')} รายการ
          </strong>
        </span>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <span>
            <span style={{ color: 'var(--text-muted)' }}>รายรับ: </span>
            <strong className="stat-number" style={{ color: 'var(--color-income)' }}>
              {maskCurrency(`+${formatThb(filteredSummary.totalIncome)}`, isPrivacyMode)}
            </strong>
          </span>
          <span>
            <span style={{ color: 'var(--text-muted)' }}>รายจ่าย: </span>
            <strong className="stat-number" style={{ color: 'var(--color-expense)' }}>
              {maskCurrency(`-${formatThb(filteredSummary.totalExpense)}`, isPrivacyMode)}
            </strong>
          </span>
          <span>
            <span style={{ color: 'var(--text-muted)' }}>สุทธิ: </span>
            <strong
              className="stat-number"
              style={{
                color:
                  filteredSummary.netBalance >= 0 ? 'var(--color-primary)' : 'var(--color-expense)',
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
            minHeight: '200px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.75rem',
            color: 'var(--text-muted)',
            padding: '2rem 1rem',
            textAlign: 'center',
          }}
        >
          <AlertCircle size={34} strokeWidth={1.5} aria-hidden="true" />
          <p style={{ fontSize: '0.925rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
            {bookScopedTransactions.length === 0
              ? activeBookId === 'all'
                ? 'ยังไม่มีรายการรายรับ-รายจ่ายในระบบ'
                : 'ยังไม่มีรายการในสมุดบัญชีนี้'
              : 'ไม่พบรายการที่ตรงกับตัวกรองที่เลือก'}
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
                ล้างตัวกรอง
              </Button>
            )}
            <Button
              variant="primary"
              size="sm"
              icon={<PlusCircle size={15} aria-hidden="true" />}
              onClick={() => openQuickAdd()}
            >
              บันทึกรายการ
            </Button>
          </div>
        </div>
      ) : isDateGrouped ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {dateGroups.map((group) => (
            <section key={group.date} aria-label={`รายการวันที่ ${group.label}`}>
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
                  สุทธิวัน{' '}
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
            แสดง {visibleTransactions.length.toLocaleString('th-TH')} จาก{' '}
            {displayedTransactions.length.toLocaleString('th-TH')} รายการ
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
              โหลดเพิ่มอีก {Math.min(PAGE_SIZE, remainingCount)} รายการ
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
