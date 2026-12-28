'use client';

import React, { useMemo, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { DateInput } from '../ui/DateInput';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { RecurringTransaction, RecurringFrequency } from '../../types/recurringTransaction';
import { Category } from '../../types/category';
import { Save, Repeat } from 'lucide-react';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { getCategoryEmoji } from '../ui/CategoryIcon';
import { getTodayDateString } from '../../utils/dateUtils';

export interface RecurringFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  recurring?: RecurringTransaction | null;
}

const WEEKDAY_OPTIONS = [
  { value: 0, labelTh: 'วันอาทิตย์', labelEn: 'Sunday' },
  { value: 1, labelTh: 'วันจันทร์', labelEn: 'Monday' },
  { value: 2, labelTh: 'วันอังคาร', labelEn: 'Tuesday' },
  { value: 3, labelTh: 'วันพุธ', labelEn: 'Wednesday' },
  { value: 4, labelTh: 'วันพฤหัสบดี', labelEn: 'Thursday' },
  { value: 5, labelTh: 'วันศุกร์', labelEn: 'Friday' },
  { value: 6, labelTh: 'วันเสาร์', labelEn: 'Saturday' },
] as const;

const MONTH_OPTIONS = [
  { value: 1, labelTh: 'มกราคม', labelEn: 'January' },
  { value: 2, labelTh: 'กุมภาพันธ์', labelEn: 'February' },
  { value: 3, labelTh: 'มีนาคม', labelEn: 'March' },
  { value: 4, labelTh: 'เมษายน', labelEn: 'April' },
  { value: 5, labelTh: 'พฤษภาคม', labelEn: 'May' },
  { value: 6, labelTh: 'มิถุนายน', labelEn: 'June' },
  { value: 7, labelTh: 'กรกฎาคม', labelEn: 'July' },
  { value: 8, labelTh: 'สิงหาคม', labelEn: 'August' },
  { value: 9, labelTh: 'กันยายน', labelEn: 'September' },
  { value: 10, labelTh: 'ตุลาคม', labelEn: 'October' },
  { value: 11, labelTh: 'พฤศจิกายน', labelEn: 'November' },
  { value: 12, labelTh: 'ธันวาคม', labelEn: 'December' },
] as const;

interface RecurringFormBodyProps {
  recurring?: RecurringTransaction | null;
  categories: Category[];
  onClose: () => void;
  onCreate: ReturnType<typeof useFinance>['addRecurringTransaction'];
  onUpdate: ReturnType<typeof useFinance>['updateRecurringTransaction'];
}

const RecurringFormBody: React.FC<RecurringFormBodyProps> = ({
  recurring,
  categories,
  onClose,
  onCreate,
  onUpdate,
}) => {
  const { isEn, t, bi, tCat } = useTranslation();
  const isEditing = Boolean(recurring);
  const todayStr = getTodayDateString();
  const initialType: 'income' | 'expense' = recurring?.type ?? 'expense';
  const initialCategories = categories.filter((c) => c.type === initialType);

  const [name, setName] = useState(recurring?.name ?? '');
  const [type, setType] = useState<'income' | 'expense'>(initialType);
  const [amount, setAmount] = useState(recurring ? String(recurring.amount) : '');
  const [categoryId, setCategoryId] = useState(
    recurring?.categoryId ?? initialCategories[0]?.id ?? ''
  );
  const [frequency, setFrequency] = useState<RecurringFrequency>(recurring?.frequency ?? 'monthly');
  const [dayOfMonth, setDayOfMonth] = useState<number>(recurring?.dayOfMonth ?? 1);
  const [dayOfWeek, setDayOfWeek] = useState<number>(recurring?.dayOfWeek ?? 1);
  const [monthOfYear, setMonthOfYear] = useState<number>(recurring?.monthOfYear ?? 1);
  const [startDate, setStartDate] = useState(recurring?.startDate ?? todayStr);
  const [endDate, setEndDate] = useState(recurring?.endDate ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === type),
    [categories, type]
  );

  const resolvedCategoryId = useMemo(() => {
    if (categoryId && filteredCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return filteredCategories[0]?.id ?? '';
  }, [categoryId, filteredCategories]);

  const handleTypeChange = (nextType: 'income' | 'expense') => {
    setType(nextType);
    const matchingCats = categories.filter((c) => c.type === nextType);
    if (!matchingCats.some((c) => c.id === categoryId)) {
      setCategoryId(matchingCats[0]?.id ?? '');
    }
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg(bi('กรุณากรอกชื่อรายการประจำ', 'Please enter a recurring item name'));
      return;
    }

    const parsedAmount = Number.parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setErrorMsg(t('calculator.invalidAmount'));
      return;
    }

    if (!resolvedCategoryId) {
      setErrorMsg(t('calculator.selectCategory'));
      return;
    }

    if (!startDate) {
      setErrorMsg(bi('กรุณาระบุวันที่เริ่มมีผล', 'Please select a start date'));
      return;
    }

    if (endDate && endDate < startDate) {
      setErrorMsg(
        bi(
          'วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มมีผล',
          'End date cannot be earlier than start date'
        )
      );
      return;
    }

    const clampedDayOfMonth = Math.min(31, Math.max(1, Math.trunc(dayOfMonth) || 1));
    const clampedDayOfWeek = Math.min(6, Math.max(0, Math.trunc(dayOfWeek) || 0));
    const clampedMonthOfYear = Math.min(12, Math.max(1, Math.trunc(monthOfYear) || 1));

    setIsSubmitting(true);
    SoundSynthesizer.playClickSound();

    try {
      if (isEditing && recurring) {
        const ok = await onUpdate(recurring.id, {
          name: trimmedName,
          type,
          amount: parsedAmount,
          categoryId: resolvedCategoryId,
          frequency,
          dayOfMonth:
            frequency === 'monthly' || frequency === 'yearly' ? clampedDayOfMonth : undefined,
          dayOfWeek: frequency === 'weekly' ? clampedDayOfWeek : undefined,
          monthOfYear: frequency === 'yearly' ? clampedMonthOfYear : undefined,
          startDate,
          endDate: endDate ? endDate : null,
          isActive: recurring.isActive,
        });
        if (ok) onClose();
      } else {
        const ok = await onCreate({
          name: trimmedName,
          type,
          amount: parsedAmount,
          categoryId: resolvedCategoryId,
          frequency,
          dayOfMonth:
            frequency === 'monthly' || frequency === 'yearly' ? clampedDayOfMonth : undefined,
          dayOfWeek: frequency === 'weekly' ? clampedDayOfWeek : undefined,
          monthOfYear: frequency === 'yearly' ? clampedMonthOfYear : undefined,
          startDate,
          endDate: endDate || undefined,
          isActive: true,
        });
        if (ok) onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.125rem' }}
    >
      {errorMsg && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--color-expense-bg)',
            border: '1px solid var(--color-expense-border)',
            color: 'var(--color-expense)',
            fontSize: '0.875rem',
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Type Toggle: Expense / Income */}
      <div>
        <label className="form-label" style={{ display: 'block', marginBottom: '0.4rem' }}>
          {bi('ประเภทรายการ', 'Transaction Type')}
        </label>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
          <button
            type="button"
            onClick={() => handleTypeChange('expense')}
            style={{
              padding: '0.625rem',
              minHeight: '42px',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: '0.875rem',
              border:
                type === 'expense'
                  ? '1.5px solid var(--color-expense)'
                  : '1px solid var(--border-color)',
              backgroundColor:
                type === 'expense' ? 'var(--color-expense-bg)' : 'var(--bg-surface-2)',
              color: type === 'expense' ? 'var(--color-expense)' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {bi('รายจ่ายประจำ', 'Recurring Expense')}
          </button>
          <button
            type="button"
            onClick={() => handleTypeChange('income')}
            style={{
              padding: '0.625rem',
              minHeight: '42px',
              borderRadius: 'var(--radius-md)',
              fontWeight: 600,
              fontSize: '0.875rem',
              border:
                type === 'income'
                  ? '1.5px solid var(--color-income)'
                  : '1px solid var(--border-color)',
              backgroundColor:
                type === 'income' ? 'var(--color-income-bg)' : 'var(--bg-surface-2)',
              color: type === 'income' ? 'var(--color-income)' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            {bi('รายรับประจำ', 'Recurring Income')}
          </button>
        </div>
      </div>

      {/* Name */}
      <div>
        <label
          htmlFor="recurring-name"
          className="form-label"
          style={{ display: 'block', marginBottom: '0.4rem' }}
        >
          {bi('ชื่อรายการประจำ', 'Item Name')}{' '}
          <span style={{ color: 'var(--color-expense)' }}>*</span>
        </label>
        <input
          id="recurring-name"
          type="text"
          required
          maxLength={100}
          placeholder={bi(
            'เช่น ค่าเช่าห้อง, เงินเดือน, Netflix, ค่าอินเทอร์เน็ต',
            'e.g., Rent, Salary, Netflix, Internet bill'
          )}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="input-field"
        />
      </div>

      {/* Amount & Category */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="recurring-amount"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.4rem' }}
          >
            {bi('จำนวนเงิน (บาท)', 'Amount (THB)')}{' '}
            <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <input
            id="recurring-amount"
            type="number"
            min="0.01"
            step="any"
            required
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="input-field stat-number"
            style={{ fontWeight: 700, fontSize: '1.05rem' }}
          />
        </div>

        <div>
          <label
            htmlFor="recurring-category"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.4rem' }}
          >
            {t('calculator.category')} <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <select
            id="recurring-category"
            value={resolvedCategoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="input-field"
          >
            {filteredCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryEmoji(c.icon)} {tCat(c)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Frequency & Conditional Schedule Fields */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            frequency === 'yearly'
              ? 'repeat(auto-fit, minmax(140px, 1fr))'
              : frequency === 'daily'
                ? '1fr'
                : 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="recurring-frequency"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.4rem' }}
          >
            {bi('ความถี่', 'Frequency')}
          </label>
          <select
            id="recurring-frequency"
            value={frequency}
            onChange={(e) => setFrequency(e.target.value as RecurringFrequency)}
            className="input-field"
          >
            <option value="monthly">{bi('รายเดือน', 'Monthly')}</option>
            <option value="weekly">{bi('รายสัปดาห์', 'Weekly')}</option>
            <option value="daily">{bi('รายวัน', 'Daily')}</option>
            <option value="yearly">{bi('รายปี', 'Yearly')}</option>
          </select>
        </div>

        {frequency === 'weekly' && (
          <div>
            <label
              htmlFor="recurring-day-of-week"
              className="form-label"
              style={{ display: 'block', marginBottom: '0.4rem' }}
            >
              {bi('วันในสัปดาห์', 'Day of Week')}
            </label>
            <select
              id="recurring-day-of-week"
              value={dayOfWeek}
              onChange={(e) => setDayOfWeek(Number(e.target.value))}
              className="input-field"
            >
              {WEEKDAY_OPTIONS.map((wd) => (
                <option key={wd.value} value={wd.value}>
                  {isEn ? wd.labelEn : wd.labelTh}
                </option>
              ))}
            </select>
          </div>
        )}

        {frequency === 'yearly' && (
          <div>
            <label
              htmlFor="recurring-month-of-year"
              className="form-label"
              style={{ display: 'block', marginBottom: '0.4rem' }}
            >
              {bi('เดือนของปี', 'Month of Year')}
            </label>
            <select
              id="recurring-month-of-year"
              value={monthOfYear}
              onChange={(e) => setMonthOfYear(Number(e.target.value))}
              className="input-field"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {isEn ? m.labelEn : m.labelTh}
                </option>
              ))}
            </select>
          </div>
        )}

        {(frequency === 'monthly' || frequency === 'yearly') && (
          <div>
            <label
              htmlFor="recurring-day-of-month"
              className="form-label"
              style={{ display: 'block', marginBottom: '0.4rem' }}
            >
              {bi('วันที่ในเดือน (1–31)', 'Day of Month (1–31)')}
            </label>
            <input
              id="recurring-day-of-month"
              type="number"
              min="1"
              max="31"
              value={dayOfMonth}
              onChange={(e) => {
                const raw = Number.parseInt(e.target.value, 10);
                setDayOfMonth(Number.isNaN(raw) ? 1 : Math.min(31, Math.max(1, raw)));
              }}
              className="input-field stat-number"
            />
          </div>
        )}
      </div>

      {/* Start Date & End Date */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div>
          <label
            htmlFor="recurring-start-date"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.4rem' }}
          >
            {bi('วันที่เริ่มมีผล', 'Start Date')}{' '}
            <span style={{ color: 'var(--color-expense)' }}>*</span>
          </label>
          <DateInput
            id="recurring-start-date"
            value={startDate}
            onChange={setStartDate}
            ariaLabel={bi('วันที่เริ่มมีผล', 'Start date')}
            required
          />
        </div>

        <div>
          <label
            htmlFor="recurring-end-date"
            className="form-label"
            style={{ display: 'block', marginBottom: '0.4rem' }}
          >
            {bi('วันที่สิ้นสุด (ถ้ามี)', 'End Date (optional)')}
          </label>
          <DateInput
            id="recurring-end-date"
            value={endDate}
            onChange={setEndDate}
            ariaLabel={bi('วันที่สิ้นสุด', 'End date')}
            min={startDate || undefined}
            clearable
          />
        </div>
      </div>

      {/* Actions */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.625rem',
          marginTop: '0.35rem',
          borderTop: '1px solid var(--border-subtle)',
          paddingTop: '0.9rem',
        }}
      >
        <Button type="button" variant="ghost" onClick={onClose} disabled={isSubmitting}>
          {t('common.cancel')}
        </Button>
        <Button
          type="submit"
          variant="primary"
          icon={<Save size={16} />}
          isLoading={isSubmitting}
        >
          {isEditing
            ? bi('บันทึกการแก้ไข', 'Save Changes')
            : bi('สร้างรายการประจำ', 'Create Recurring Item')}
        </Button>
      </div>
    </form>
  );
};

export const RecurringFormModal: React.FC<RecurringFormModalProps> = ({
  isOpen,
  onClose,
  recurring,
}) => {
  const { categories, addRecurringTransaction, updateRecurringTransaction } = useFinance();
  const { bi } = useTranslation();
  const isEditing = Boolean(recurring);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="540px"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
          <span
            style={{
              width: '30px',
              height: '30px',
              borderRadius: 'var(--radius-sm)',
              backgroundColor: 'var(--color-primary-bg)',
              color: 'var(--color-primary)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Repeat size={16} />
          </span>
          <span>
            {isEditing
              ? bi('แก้ไขรายการประจำ', 'Edit Recurring Item')
              : bi('สร้างรายการประจำใหม่', 'New Recurring Item')}
          </span>
        </div>
      }
    >
      {isOpen && (
        <RecurringFormBody
          key={recurring ? `${recurring.id}-${recurring.updatedAt}` : 'new-recurring'}
          recurring={recurring}
          categories={categories}
          onClose={onClose}
          onCreate={addRecurringTransaction}
          onUpdate={updateRecurringTransaction}
        />
      )}
    </Modal>
  );
};

export default RecurringFormModal;
