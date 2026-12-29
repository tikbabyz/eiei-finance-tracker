'use client';

import React, { useMemo, useState } from 'react';
import { Repeat, Plus, Play, Pause, Trash2, Edit2, Zap, Clock } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { useTranslation } from '../../i18n/useTranslation';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CategoryIcon } from '../ui/CategoryIcon';
import { RecurringFormModal } from '../recurring/RecurringFormModal';
import { formatRecurringScheduleLabel } from '../recurring/RecurringManagerModal';
import { round2 } from '../../utils/dateUtils';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

type RecurringFilter = 'all' | 'active' | 'paused';

function normalizeToMonthly(item: RecurringTransaction): number {
  switch (item.frequency) {
    case 'daily':
      return item.amount * 30;
    case 'weekly':
      return item.amount * 4.33;
    case 'monthly':
      return item.amount;
    case 'yearly':
      return item.amount / 12;
  }
}

export const RecurringListPanel: React.FC = () => {
  const {
    recurringTransactions,
    categories,
    deleteRecurringTransaction,
    toggleRecurringActive,
    processRecurringTransactions,
  } = useFinance();
  const { locale, t, bi, tCat, formatDate } = useTranslation();

  const [filterMode, setFilterMode] = useState<RecurringFilter>('all');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringTransaction | null>(null);
  const [deletingItem, setDeletingItem] = useState<RecurringTransaction | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const { monthlyExpenseTotal, monthlyIncomeTotal, activeCount, pausedCount } = useMemo(() => {
    let exp = 0;
    let inc = 0;
    let active = 0;
    let paused = 0;

    for (const item of recurringTransactions) {
      if (item.isActive) {
        active += 1;
        const normalized = normalizeToMonthly(item);
        if (item.type === 'expense') exp += normalized;
        else inc += normalized;
      } else {
        paused += 1;
      }
    }

    return {
      monthlyExpenseTotal: round2(exp),
      monthlyIncomeTotal: round2(inc),
      activeCount: active,
      pausedCount: paused,
    };
  }, [recurringTransactions]);

  const filteredItems = useMemo(() => {
    if (filterMode === 'active') return recurringTransactions.filter((r) => r.isActive);
    if (filterMode === 'paused') return recurringTransactions.filter((r) => !r.isActive);
    return recurringTransactions;
  }, [recurringTransactions, filterMode]);

  const handleProcessNow = async () => {
    setIsProcessing(true);
    SoundSynthesizer.playCoinSound();
    try {
      await processRecurringTransactions();
    } finally {
      setIsProcessing(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setIsDeleting(true);
    try {
      await deleteRecurringTransaction(deletingItem.id);
      setDeletingItem(null);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section style={{ marginTop: '1.75rem' }}>
      <Card padding="md">
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
            paddingBottom: '1rem',
            borderBottom: '1px solid var(--border-subtle)',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <Repeat size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
                {bi('รายการรับ-จ่ายประจำอัตโนมัติ (Recurring)', 'Automated Recurring Transactions')}
              </h2>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0 }}>
                {bi(
                  'จัดการบิลรายเดือน เงินเดือน และสมาชิกบริการที่เกิดซ้ำ เชื่อมต่อตรงกับปฏิทิน TT Planner',
                  'Manage monthly bills, salary, and subscriptions synced directly with TT Planner'
                )}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Zap size={14} color="var(--color-warning)" />}
              onClick={handleProcessNow}
              isLoading={isProcessing}
            >
              {bi('ตรวจสอบรายการวันนี้', 'Check Due Today')}
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={15} />}
              onClick={() => {
                SoundSynthesizer.playClickSound();
                setEditingItem(null);
                setIsFormOpen(true);
              }}
            >
              {bi('เพิ่มรายการประจำ', 'Add Recurring')}
            </Button>
          </div>
        </div>

        {/* Normalized Monthly Summary Strip + Active/Paused Filter */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '0.85rem',
            marginBottom: '1rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <div
              style={{
                padding: '0.5rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-expense-bg)',
                border: '1px solid var(--color-expense-border)',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block' }}>
                {bi('รายจ่ายประจำเฉลี่ย/เดือน', 'Avg. Monthly Expense')}
              </span>
              <strong className="stat-number" style={{ fontSize: '0.975rem', color: 'var(--color-expense)' }}>
                -฿{monthlyExpenseTotal.toLocaleString('th-TH')}
              </strong>
            </div>

            <div
              style={{
                padding: '0.5rem 0.85rem',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-income-bg)',
                border: '1px solid var(--color-income-border)',
              }}
            >
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', display: 'block' }}>
                {bi('รายรับประจำเฉลี่ย/เดือน', 'Avg. Monthly Income')}
              </span>
              <strong className="stat-number" style={{ fontSize: '0.975rem', color: 'var(--color-income)' }}>
                +฿{monthlyIncomeTotal.toLocaleString('th-TH')}
              </strong>
            </div>
          </div>

          {/* Filter Pills */}
          <div
            className="sub-tabs"
            role="tablist"
            aria-label={bi('กรองสถานะรายการประจำ', 'Filter recurring status')}
          >
            {(
              [
                {
                  key: 'all',
                  label: bi(
                    `ทั้งหมด (${recurringTransactions.length})`,
                    `All (${recurringTransactions.length})`
                  ),
                },
                {
                  key: 'active',
                  label: bi(`เปิดใช้งาน (${activeCount})`, `Active (${activeCount})`),
                },
                {
                  key: 'paused',
                  label: bi(`พักชั่วคราว (${pausedCount})`, `Paused (${pausedCount})`),
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={filterMode === tab.key}
                onClick={() => setFilterMode(tab.key)}
                className={`sub-tab-btn ${filterMode === tab.key ? 'active' : ''}`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        {filteredItems.length === 0 ? (
          <div
            style={{
              padding: '2.25rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px dashed var(--border-color)',
              textAlign: 'center',
            }}
          >
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)', margin: 0 }}>
              {recurringTransactions.length === 0
                ? bi(
                    'ยังไม่มีรายการประจำ — เริ่มเพิ่มเงินเดือน ค่าเช่า ค่าเน็ต หรือบริการรายเดือนของคุณ',
                    'No recurring items yet — add your salary, rent, internet bill, or subscriptions'
                  )
                : bi(
                    'ไม่พบรายการประจำในตัวกรองที่เลือก',
                    'No recurring items match the selected filter'
                  )}
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
            {filteredItems.map((item) => {
              const cat = categoryMap.get(item.categoryId);
              const isExpense = item.type === 'expense';
              const catColor = cat?.color || 'var(--color-primary)';

              return (
                <div
                  key={item.id}
                  style={{
                    padding: '0.85rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    backgroundColor: 'var(--bg-surface-2)',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    opacity: item.isActive ? 1 : 0.62,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      flex: '1 1 240px',
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: `color-mix(in srgb, ${catColor} 15%, transparent)`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <CategoryIcon icon={cat?.icon || 'Repeat'} color={catColor} size={19} />
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
                          {item.name}
                        </span>
                        <span
                          style={{
                            fontSize: '0.6875rem',
                            fontWeight: 600,
                            padding: '0.12rem 0.48rem',
                            borderRadius: 'var(--radius-pill)',
                            backgroundColor: item.isActive
                              ? 'var(--color-income-bg)'
                              : 'var(--bg-card)',
                            color: item.isActive ? 'var(--color-income)' : 'var(--text-muted)',
                            border: '1px solid var(--border-subtle)',
                          }}
                        >
                          {item.isActive ? bi('เปิดใช้งาน', 'Active') : bi('พักชั่วคราว', 'Paused')}
                        </span>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.22rem',
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            padding: '0.12rem 0.5rem',
                            borderRadius: 'var(--radius-pill)',
                            backgroundColor: 'var(--color-primary-bg)',
                            color: 'var(--color-primary)',
                          }}
                        >
                          <Clock size={11} />
                          {formatRecurringScheduleLabel(item, locale)}
                        </span>
                      </div>

                      <div
                        style={{
                          fontSize: '0.75rem',
                          color: 'var(--text-muted)',
                          marginTop: '0.2rem',
                          display: 'flex',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: '0.35rem',
                        }}
                      >
                        <span>{cat ? tCat(cat) : bi('หมวดหมู่ทั่วไป', 'General')}</span>
                        <span>•</span>
                        <span>
                          {bi('เริ่ม', 'Starts')} {formatDate(item.startDate)}
                        </span>
                        {item.endDate && (
                          <>
                            <span>•</span>
                            <span>
                              {bi('สิ้นสุด', 'Ends')} {formatDate(item.endDate)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexShrink: 0 }}>
                    <div
                      className="stat-number"
                      style={{
                        fontWeight: 700,
                        fontSize: '1rem',
                        color: isExpense ? 'var(--color-expense)' : 'var(--color-income)',
                      }}
                    >
                      {isExpense ? '-' : '+'}฿
                      {item.amount.toLocaleString('th-TH', {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })}
                    </div>

                    {/* CORRECT Play/Pause icons: Pause when active to pause, Play when paused to resume */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                      <button
                        type="button"
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          void toggleRecurringActive(item.id);
                        }}
                        aria-label={
                          item.isActive
                            ? bi(`พักรายการ ${item.name}`, `Pause ${item.name}`)
                            : bi(`เปิดใช้งานรายการ ${item.name}`, `Resume ${item.name}`)
                        }
                        title={
                          item.isActive
                            ? bi('พักการใช้งานชั่วคราว', 'Pause recurring item')
                            : bi('เปิดใช้งานต่อ', 'Resume recurring item')
                        }
                        className="icon-btn"
                        style={{
                          width: '36px',
                          height: '36px',
                          color: item.isActive ? 'var(--color-warning)' : 'var(--color-income)',
                        }}
                      >
                        {item.isActive ? <Pause size={15} /> : <Play size={15} />}
                      </button>

                      <div className="tt-action-pair" style={{ marginLeft: '0.15rem' }}>
                        <button
                          type="button"
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            setEditingItem(item);
                            setIsFormOpen(true);
                          }}
                          aria-label={bi(`แก้ไขรายการ ${item.name}`, `Edit ${item.name}`)}
                          title={bi('แก้ไขรายการประจำ', 'Edit recurring item')}
                          className="icon-btn"
                          style={{ width: '38px', height: '38px' }}
                        >
                          <Edit2 size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            setDeletingItem(item);
                          }}
                          aria-label={bi(`ลบรายการ ${item.name}`, `Delete ${item.name}`)}
                          title={bi('ลบรายการประจำ', 'Delete recurring item')}
                          className="icon-btn"
                          style={{
                            width: '38px',
                            height: '38px',
                            color: 'var(--color-expense)',
                            backgroundColor: 'var(--color-expense-bg)',
                            borderColor: 'var(--color-expense-border)',
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Recurring Create/Edit Form Modal */}
      <RecurringFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setEditingItem(null);
        }}
        recurring={editingItem}
      />

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        maxWidth="420px"
        title={bi('ยืนยันการลบรายการประจำ', 'Confirm Delete Recurring Item')}
        footer={
          <>
            <Button variant="ghost" onClick={() => setDeletingItem(null)} disabled={isDeleting}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
            >
              {bi('ลบรายการประจำ', 'Delete Item')}
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          {bi('คุณต้องการลบรายการประจำ ', 'Are you sure you want to delete recurring item ')}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingItem?.name}&rdquo;
          </strong>{' '}
          {bi(
            'ใช่หรือไม่? ธุรกรรมที่เคยสร้างไว้ก่อนหน้าจะยังคงอยู่ในระบบ',
            '? Previously created transactions will remain intact.'
          )}
        </p>
      </Modal>
    </section>
  );
};

export default RecurringListPanel;
