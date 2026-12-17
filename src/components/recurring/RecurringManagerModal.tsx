'use client';

import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { CategoryIcon } from '../ui/CategoryIcon';
import { RecurringFormModal } from './RecurringFormModal';
import { Repeat, Plus, Play, Pause, Trash2, Edit2, Zap, Clock } from 'lucide-react';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { formatThaiDateAD } from '../../utils/dateUtils';

export interface RecurringManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const WEEKDAY_NAMES = [
  'อาทิตย์',
  'จันทร์',
  'อังคาร',
  'พุธ',
  'พฤหัสบดี',
  'ศุกร์',
  'เสาร์',
] as const;

const SHORT_MONTHS = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

export function formatRecurringScheduleLabel(item: RecurringTransaction): string {
  switch (item.frequency) {
    case 'daily':
      return 'ทุกวัน';
    case 'weekly': {
      const idx = item.dayOfWeek ?? 1;
      const dayLabel = WEEKDAY_NAMES[idx] ?? 'จันทร์';
      return `ทุกวัน${dayLabel}`;
    }
    case 'monthly':
      return `ทุกวันที่ ${item.dayOfMonth ?? 1}`;
    case 'yearly': {
      const mIdx = Math.min(12, Math.max(1, item.monthOfYear ?? 1)) - 1;
      return `ทุกวันที่ ${item.dayOfMonth ?? 1} ${SHORT_MONTHS[mIdx]}`;
    }
  }
}

export const RecurringManagerModal: React.FC<RecurringManagerModalProps> = ({
  isOpen,
  onClose,
}) => {
  const {
    recurringTransactions,
    categories,
    deleteRecurringTransaction,
    toggleRecurringActive,
    processRecurringTransactions,
  } = useFinance();

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringTransaction | null>(null);
  const [deletingItem, setDeletingItem] = useState<RecurringTransaction | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const getCategory = (catId: string) => categories.find((c) => c.id === catId);

  const handleCreateNew = () => {
    SoundSynthesizer.playClickSound();
    setEditingItem(null);
    setIsFormOpen(true);
  };

  const handleEdit = (item: RecurringTransaction) => {
    SoundSynthesizer.playClickSound();
    setEditingItem(item);
    setIsFormOpen(true);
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

  const handleToggle = async (id: string) => {
    SoundSynthesizer.playClickSound();
    await toggleRecurringActive(id);
  };

  const handleProcessNow = async () => {
    setIsProcessing(true);
    SoundSynthesizer.playCoinSound();
    try {
      await processRecurringTransactions();
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="660px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--color-primary-bg)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Repeat size={18} />
            </div>
            <div>
              <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                รายการประจำอัตโนมัติ (Recurring)
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 400 }}>
                ตั้งค่ารายรับและบิลประจำให้ระบบช่วยลงรายการอัตโนมัติเมื่อถึงกำหนด
              </div>
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Top Actions: Process Now & Add New */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
            }}
          >
            <Button
              variant="secondary"
              size="sm"
              icon={<Zap size={14} color="var(--color-warning)" />}
              onClick={handleProcessNow}
              isLoading={isProcessing}
              title="ตรวจสอบและสร้างรายการประจำที่ถึงกำหนดในวันนี้ทันที"
            >
              ตรวจสอบรายการวันนี้ทันที
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<Plus size={15} />}
              onClick={handleCreateNew}
            >
              สร้างรายการประจำใหม่
            </Button>
          </div>

          {/* List of Recurring Items */}
          {recurringTransactions.length === 0 ? (
            <div
              style={{
                padding: '2.5rem 1rem',
                textAlign: 'center',
                borderRadius: 'var(--radius-lg)',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px dashed var(--border-color)',
              }}
            >
              <Repeat
                size={34}
                color="var(--text-muted)"
                style={{ margin: '0 auto 0.75rem auto', opacity: 0.55 }}
              />
              <div
                style={{
                  fontSize: '0.9375rem',
                  fontWeight: 600,
                  color: 'var(--text-primary)',
                  marginBottom: '0.25rem',
                }}
              >
                ยังไม่มีรายการประจำ
              </div>
              <p
                style={{
                  fontSize: '0.8125rem',
                  color: 'var(--text-muted)',
                  margin: 0,
                  maxWidth: '340px',
                  marginInline: 'auto',
                }}
              >
                สร้างรายการประจำ เช่น เงินเดือนทุกวันที่ 25 หรือค่าเช่าห้องทุกวันที่ 1 เพื่อให้ระบบช่วยติดตามและคำนวณ Safe-to-Spend
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {recurringTransactions.map((item) => {
                const cat = getCategory(item.categoryId);
                const isExpense = item.type === 'expense';
                const catColor = cat?.color || 'var(--color-primary)';
                return (
                  <div
                    key={item.id}
                    className="fintech-card"
                    style={{
                      padding: '0.875rem 1rem',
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
                          width: '40px',
                          height: '40px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: `color-mix(in srgb, ${catColor} 14%, transparent)`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <CategoryIcon icon={cat?.icon || 'Repeat'} color={catColor} size={20} />
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontWeight: 600,
                              fontSize: '0.9375rem',
                              color: 'var(--text-primary)',
                              textOverflow: 'ellipsis',
                              overflow: 'hidden',
                              whiteSpace: 'nowrap',
                            }}
                          >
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
                                : 'var(--bg-surface-2)',
                              color: item.isActive ? 'var(--color-income)' : 'var(--text-muted)',
                            }}
                          >
                            {item.isActive ? 'เปิดใช้งาน' : 'พักชั่วคราว'}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.75rem',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            flexWrap: 'wrap',
                            gap: '0.35rem',
                            marginTop: '0.2rem',
                          }}
                        >
                          <Clock size={12} />
                          <span>{formatRecurringScheduleLabel(item)}</span>
                          <span>•</span>
                          <span>{cat?.name || 'หมวดหมู่ทั่วไป'}</span>
                          {item.lastProcessedDate && (
                            <>
                              <span>•</span>
                              <span>ล่าสุด: {formatThaiDateAD(item.lastProcessedDate)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.875rem', flexShrink: 0 }}>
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

                      {/* Control buttons — Pause when active, Play when paused */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <button
                          type="button"
                          onClick={() => handleToggle(item.id)}
                          aria-label={item.isActive ? `พักรายการ ${item.name}` : `เปิดใช้งานรายการ ${item.name}`}
                          title={item.isActive ? 'พักการใช้งานชั่วคราว' : 'เปิดใช้งานรายการนี้'}
                          className="icon-btn"
                          style={{
                            width: '36px',
                            height: '36px',
                            color: item.isActive ? 'var(--color-warning)' : 'var(--color-income)',
                          }}
                        >
                          {item.isActive ? <Pause size={15} /> : <Play size={15} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          aria-label={`แก้ไขรายการ ${item.name}`}
                          title="แก้ไขรายการ"
                          className="icon-btn"
                          style={{ width: '36px', height: '36px' }}
                        >
                          <Edit2 size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            setDeletingItem(item);
                          }}
                          aria-label={`ลบรายการ ${item.name}`}
                          title="ลบรายการประจำนี้"
                          className="icon-btn"
                          style={{
                            width: '36px',
                            height: '36px',
                            color: 'var(--color-expense)',
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

      {/* Nested Form Modal */}
      <RecurringFormModal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        recurring={editingItem}
      />

      {/* Accessible Delete Confirmation Modal */}
      <Modal
        isOpen={Boolean(deletingItem)}
        onClose={() => setDeletingItem(null)}
        maxWidth="420px"
        title="ยืนยันการลบรายการประจำ"
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => setDeletingItem(null)}
              disabled={isDeleting}
            >
              ยกเลิก
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={15} />}
              onClick={handleConfirmDelete}
              isLoading={isDeleting}
            >
              ลบรายการประจำ
            </Button>
          </>
        }
      >
        <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
          คุณต้องการลบรายการประจำ{' '}
          <strong style={{ color: 'var(--text-primary)' }}>
            &ldquo;{deletingItem?.name}&rdquo;
          </strong>{' '}
          ใช่หรือไม่? ธุรกรรมที่เคยบันทึกไว้ก่อนหน้าจะไม่ถูกลบไปด้วย
        </p>
      </Modal>
    </>
  );
};

export default RecurringManagerModal;
