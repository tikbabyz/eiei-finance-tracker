'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, BookOpen, Check, Sparkles, Trash2 } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { AccountBook, BOOK_PRESETS, DEFAULT_BOOK_ID } from '../../types/book';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { AVAILABLE_LUCIDE_ICONS, CategoryIcon } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

const BOOK_COLOR_SWATCHES = [
  '#e8729a',
  '#f08ca8',
  '#5c85c6',
  '#9b85d4',
  '#2d9f74',
  '#d48a28',
  '#dc5774',
  '#46a6a6',
  '#e07a5f',
  '#7b8cde',
] as const;

const BOOK_ICON_OPTIONS: readonly string[] = [
  'BookOpen',
  ...AVAILABLE_LUCIDE_ICONS,
];

const PRESET_EN_LABELS: Readonly<Record<string, string>> = {
  ท่องเที่ยว: 'Travel',
  'ครอบครัว / แฟน': 'Family / Partner',
  'งาน / ธุรกิจ': 'Work / Business',
  สัตว์เลี้ยง: 'Pets',
};

function renderBookIcon(icon: string, size: number, color?: string) {
  if (icon === 'BookOpen') {
    return <BookOpen size={size} color={color} aria-hidden="true" />;
  }
  return <CategoryIcon icon={icon} size={size} color={color} />;
}

export interface BookFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  book?: AccountBook | null;
}

interface BookFormInnerProps {
  book?: AccountBook | null;
  onClose: () => void;
}

const BookFormInner: React.FC<BookFormInnerProps> = ({ book, onClose }) => {
  const { addBook, updateBook, deleteBook, transactions } = useFinance();
  const { bi, isEn, t, tBook } = useTranslation();

  const isEditing = Boolean(book);
  const isDefaultBook = Boolean(book?.isDefault);

  const [name, setName] = useState(book?.name ?? '');
  const [icon, setIcon] = useState(book?.icon ?? 'BookOpen');
  const [color, setColor] = useState(book?.color ?? '#e8729a');
  const [openingBalance, setOpeningBalance] = useState(
    book && (book.openingBalance ?? 0) !== 0 ? String(book.openingBalance) : ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const linkedTxCount = useMemo(() => {
    if (!book) return 0;
    return transactions.filter((tx) => (tx.bookId ?? DEFAULT_BOOK_ID) === book.id).length;
  }, [book, transactions]);

  const getPresetLabel = (preset: (typeof BOOK_PRESETS)[number]) =>
    isEn ? (PRESET_EN_LABELS[preset.name] ?? preset.name) : preset.name;

  const handleApplyPreset = (preset: (typeof BOOK_PRESETS)[number]) => {
    SoundSynthesizer.playClickSound();
    setName(getPresetLabel(preset));
    setIcon(preset.icon);
    setColor(preset.color);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg(bi('กรุณาระบุชื่อสมุดบัญชี', 'Please enter a book name'));
      return;
    }

    const parsedOpening =
      openingBalance.trim() === '' ? 0 : Number.parseFloat(openingBalance.trim());
    if (!Number.isFinite(parsedOpening)) {
      setErrorMsg(bi('ยอดเงินตั้งต้นต้องเป็นตัวเลขที่ถูกต้อง', 'Opening balance must be a valid number'));
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = book
        ? await updateBook(book.id, {
            name: trimmed,
            icon,
            color,
            openingBalance: parsedOpening,
          })
        : await addBook({
            name: trimmed,
            icon,
            color,
            openingBalance: parsedOpening,
          });

      if (ok) {
        SoundSynthesizer.playCoinSound();
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!book || book.isDefault) return;
    setIsDeleting(true);
    try {
      const ok = await deleteBook(book.id);
      if (ok) {
        SoundSynthesizer.playClickSound();
        onClose();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}
      data-testid="book-form"
    >
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.68rem 0.85rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
            fontSize: '0.84rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Live Preview Banner */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '0.85rem',
          borderRadius: 'var(--radius-md)',
          backgroundColor: 'var(--surface-2)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.55rem',
            padding: '0.45rem 0.95rem 0.45rem 0.5rem',
            borderRadius: 'var(--radius-pill)',
            backgroundColor: 'var(--bg-card)',
            border: `2px solid ${color}`,
            boxShadow: 'var(--shadow-xs)',
          }}
        >
          <span
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '50%',
              backgroundColor: `${color}22`,
              color,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {renderBookIcon(icon, 16, color)}
          </span>
          <span style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            {name.trim() || bi('ชื่อสมุดบัญชีใหม่', 'New Account Book')}
          </span>
        </div>
      </div>

      {/* 1-Click Presets */}
      {!isDefaultBook && (
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              marginBottom: '0.45rem',
            }}
          >
            <Sparkles size={13} color="var(--accent-primary)" aria-hidden="true" />
            <span>
              {bi('เทมเพลตสมุดยอดนิยม (คลิกเลือกทันที)', 'Popular presets (1-click)')}
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.42rem' }}>
            {BOOK_PRESETS.map((preset) => {
              const label = getPresetLabel(preset);
              return (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    padding: '0.34rem 0.72rem',
                    borderRadius: 'var(--radius-pill)',
                    backgroundColor: `${preset.color}18`,
                    border: `1.5px solid ${preset.color}48`,
                    color: 'var(--text-primary)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                  }}
                >
                  {renderBookIcon(preset.icon, 13, preset.color)}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Book Name Input */}
      <div>
        <label
          htmlFor="book-name-input"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          {t('wallet.bookName')} <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="book-name-input"
          type="text"
          maxLength={40}
          required
          autoFocus
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={bi(
            'เช่น ท่องเที่ยวญี่ปุ่น, ค่าใช้จ่ายครอบครัว',
            'e.g. Japan Trip, Family Expenses'
          )}
          className="input-field"
        />
      </div>

      {/* Opening Balance Input */}
      <div>
        <label
          htmlFor="book-opening-balance-input"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.35rem' }}
        >
          {bi('ยอดเงินตั้งต้นในบัญชี (บาท)', 'Opening Balance (THB)')}
        </label>
        <div style={{ position: 'relative' }}>
          <span
            style={{
              position: 'absolute',
              left: '0.85rem',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              fontWeight: 600,
              pointerEvents: 'none',
            }}
          >
            ฿
          </span>
          <input
            id="book-opening-balance-input"
            type="number"
            step="any"
            value={openingBalance}
            onChange={(e) => setOpeningBalance(e.target.value)}
            placeholder="0.00"
            className="input-field stat-number"
            style={{ paddingLeft: '2rem', fontWeight: 600 }}
          />
        </div>
        <p style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: '0.28rem' }}>
          {bi(
            'ยอดเงินที่มีอยู่แล้วก่อนเริ่มจด จะรวมอยู่ในยอดสะสมจริงของสมุดโดยไม่นับเป็นรายรับในกราฟ',
            'Existing balance before tracking — included in real wallet balance without inflating income charts'
          )}
        </p>
      </div>

      {/* Pastel Color Swatches */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          {t('wallet.bookColor')}
        </span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {BOOK_COLOR_SWATCHES.map((swatch) => {
            const isSelected = color.toLowerCase() === swatch.toLowerCase();
            return (
              <button
                key={swatch}
                type="button"
                aria-label={bi(`เลือกสี ${swatch}`, `Select color ${swatch}`)}
                aria-pressed={isSelected}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setColor(swatch);
                }}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  backgroundColor: swatch,
                  border: isSelected ? '2.5px solid var(--text-primary)' : '2px solid transparent',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#ffffff',
                  transform: isSelected ? 'scale(1.1)' : 'scale(1)',
                  transition: 'transform 0.14s ease',
                }}
              >
                {isSelected && <Check size={15} strokeWidth={3} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Icon Picker */}
      <div>
        <span className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          {t('wallet.bookIcon')}
        </span>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(40px, 1fr))',
            gap: '0.4rem',
            maxHeight: '164px',
            overflowY: 'auto',
            padding: '0.5rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {BOOK_ICON_OPTIONS.map((iconName) => {
            const isSelected = icon === iconName;
            return (
              <button
                key={iconName}
                type="button"
                aria-label={bi(`เลือกไอคอน ${iconName}`, `Select icon ${iconName}`)}
                aria-pressed={isSelected}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setIcon(iconName);
                }}
                style={{
                  height: '38px',
                  borderRadius: 'var(--radius-sm)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: isSelected ? `${color}24` : 'var(--bg-card)',
                  border: isSelected ? `1.5px solid ${color}` : '1px solid var(--border-subtle)',
                  color: isSelected ? color : 'var(--text-secondary)',
                }}
              >
                {renderBookIcon(iconName, 17, isSelected ? color : undefined)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Accessible Delete Confirmation Warning (Non-default books only) */}
      {isEditing && !isDefaultBook && (
        <div
          style={{
            padding: '0.75rem 0.9rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: confirmingDelete ? 'var(--color-expense-bg)' : 'var(--surface-2)',
            border: confirmingDelete
              ? '1.5px solid var(--color-expense-border)'
              : '1px solid var(--border-subtle)',
          }}
        >
          {!confirmingDelete ? (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.6rem',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {bi('ต้องการลบสมุดบัญชีนี้หรือไม่?', 'Want to delete this account book?')}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                icon={<Trash2 size={14} />}
                onClick={() => setConfirmingDelete(true)}
                style={{ color: 'var(--color-expense)' }}
              >
                {t('wallet.deleteBook')}
              </Button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }} role="alert">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.45rem',
                  fontSize: '0.8rem',
                  color: 'var(--color-expense)',
                  lineHeight: 1.45,
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} aria-hidden="true" />
                <span>
                  {isEn ? (
                    <>
                      Delete book <strong>&ldquo;{tBook(book)}&rdquo;</strong>? All{' '}
                      <strong className="stat-number">{linkedTxCount}</strong> transactions in this book will
                      be safely moved to <strong>&ldquo;{t('wallet.mainBook')}&rdquo;</strong> without data
                      loss.
                    </>
                  ) : (
                    <>
                      ยืนยันลบสมุด <strong>&ldquo;{tBook(book)}&rdquo;</strong>? ธุรกรรมทั้งหมดในสมุดนี้ (
                      <strong className="stat-number">{linkedTxCount}</strong> รายการ) จะถูกย้ายไปเก็บใน{' '}
                      <strong>&ldquo;{t('wallet.mainBook')}&rdquo;</strong> อย่างปลอดภัยและไม่สูญหาย
                    </>
                  )}
                </span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setConfirmingDelete(false)}
                  disabled={isDeleting}
                >
                  {t('common.cancel')}
                </Button>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  icon={<Trash2 size={14} />}
                  onClick={handleConfirmDelete}
                  isLoading={isDeleting}
                >
                  {bi('ยืนยันลบสมุด', 'Confirm Delete')}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submit Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.6rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.85rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" isLoading={isSubmitting}>
          {isEditing
            ? bi('บันทึกการแก้ไข', 'Save Changes')
            : bi('สร้างสมุดบัญชี', 'Create Book')}
        </Button>
      </div>
    </form>
  );
};

export const BookFormModal: React.FC<BookFormModalProps> = ({ isOpen, onClose, book }) => {
  const { bi, tBook } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="500px"
      data-testid="book-form-modal"
      title={
        book
          ? bi(`แก้ไขสมุดบัญชี: ${tBook(book)}`, `Edit Book: ${tBook(book)}`)
          : bi('เพิ่มสมุดบัญชีใหม่', 'New Account Book')
      }
    >
      {isOpen && <BookFormInner key={book?.id ?? 'new-book'} book={book} onClose={onClose} />}
    </Modal>
  );
};

export default BookFormModal;
