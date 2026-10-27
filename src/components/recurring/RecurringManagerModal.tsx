'use client';

import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { useFinance } from '../../context/FinanceContext';
import { RecurringTransaction } from '../../types/recurringTransaction';
import { CategoryIcon } from '../ui/CategoryIcon';
import { RecurringFormModal } from './RecurringFormModal';
import { Repeat, Plus, Play, Pause, Trash2, Edit2, Zap, CheckCircle2, Clock } from 'lucide-react';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';

export interface RecurringManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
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
  const [isProcessing, setIsProcessing] = useState(false);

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

  const handleDelete = async (item: RecurringTransaction) => {
    SoundSynthesizer.playClickSound();
    const confirmed = window.confirm(`คุณแน่ใจหรือไม่ว่าต้องการลบรายการประจำ "${item.name}"?`);
    if (confirmed) {
      await deleteRecurringTransaction(item.id);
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

  const getFrequencyLabel = (item: RecurringTransaction) => {
    switch (item.frequency) {
      case 'daily':
        return 'ทุกวัน';
      case 'weekly':
        return 'ทุกสัปดาห์';
      case 'monthly':
        return `ทุกวันที่ ${item.dayOfMonth || 1} ของเดือน`;
      case 'yearly':
        return `ทุกปี วันที่ ${item.dayOfMonth || 1}/${item.monthOfYear || 1}`;
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={onClose}
        maxWidth="640px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: 'var(--radius-pill)',
                backgroundColor: 'rgba(99, 102, 241, 0.12)',
                color: 'var(--color-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Repeat size={18} />
            </div>
            <div>
              <div style={{ fontSize: '1.125rem', fontWeight: 700 }}>รายการประจำอัตโนมัติ (Recurring)</div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                ตั้งค่ารายรับ/รายจ่ายที่เกิดขึ้นซ้ำๆ ให้ระบบสร้างรายการให้อัตโนมัติเมื่อถึงกำหนด
              </div>
            </div>
          </div>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Top Actions: Add New & Process Now */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
            <Button
              variant="secondary"
              size="sm"
              icon={<Zap size={14} color="#f59e0b" />}
              onClick={handleProcessNow}
              disabled={isProcessing}
              title="ตรวจสอบและสร้างรายการประจำที่ถึงกำหนดในวันนี้ทันที"
            >
              {isProcessing ? 'กำลังตรวจสอบ...' : 'ตรวจสอบรายการวันนี้ทันที'}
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
                backgroundColor: 'var(--bg-surface-elevated, rgba(0,0,0,0.02))',
                border: '1px dashed var(--border-subtle)',
              }}
            >
              <Repeat size={36} color="var(--text-muted)" style={{ margin: '0 auto 0.75rem auto', opacity: 0.5 }} />
              <div style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text-main)', marginBottom: '0.25rem' }}>
                ยังไม่มีรายการประจำ
              </div>
              <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)', margin: 0, maxWidth: '340px', marginInline: 'auto' }}>
                คุณสามารถสร้างรายการประจำ เช่น เงินเดือนทุกวันที่ 25 หรือค่าเช่าห้องทุกวันที่ 1 เพื่อไม่ต้องกรอกซ้ำทุกเดือน
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.625rem' }}>
              {recurringTransactions.map((item) => {
                const cat = getCategory(item.categoryId);
                const isExpense = item.type === 'expense';
                return (
                  <div
                    key={item.id}
                    className="glass-card"
                    style={{
                      padding: '0.875rem 1rem',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid var(--border-card)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.75rem',
                      opacity: item.isActive ? 1 : 0.6,
                      transition: 'all 0.2s ease',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 240px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '40px',
                          height: '40px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: cat?.color ? `${cat.color}15` : 'rgba(0,0,0,0.05)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <CategoryIcon icon={cat?.icon || 'Circle'} color={cat?.color || '#6366f1'} size={20} />
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span style={{ fontWeight: 600, fontSize: '0.9375rem', color: 'var(--text-main)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                            {item.name}
                          </span>
                          <span
                            style={{
                              fontSize: '0.6875rem',
                              fontWeight: 600,
                              padding: '0.1rem 0.4rem',
                              borderRadius: 'var(--radius-pill)',
                              backgroundColor: item.isActive ? 'rgba(16, 185, 129, 0.1)' : 'rgba(156, 163, 175, 0.15)',
                              color: item.isActive ? 'var(--color-success)' : 'var(--text-muted)',
                            }}
                          >
                            {item.isActive ? 'เปิดใช้งาน' : 'พักชั่วคราว'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.15rem' }}>
                          <Clock size={12} />
                          <span>{getFrequencyLabel(item)}</span>
                          <span>•</span>
                          <span>{cat?.name || 'หมวดหมู่ทั่วไป'}</span>
                          {item.lastProcessedDate && (
                            <>
                              <span>•</span>
                              <span>บันทึกล่าสุด: {item.lastProcessedDate}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
                      <div style={{ textAlign: 'right' }}>
                        <div
                          style={{
                            fontWeight: 700,
                            fontSize: '1rem',
                            color: isExpense ? 'var(--color-danger)' : 'var(--color-success)',
                          }}
                        >
                          {isExpense ? '-' : '+'}฿{item.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </div>
                      </div>

                      {/* Control buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <button
                          type="button"
                          onClick={() => handleToggle(item.id)}
                          title={item.isActive ? 'พักการใช้งานชั่วคราว' : 'เปิดใช้งานรายการนี้'}
                          style={{
                            padding: '0.35rem',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-card)',
                            backgroundColor: 'transparent',
                            color: item.isActive ? 'var(--color-success)' : 'var(--text-muted)',
                            cursor: 'pointer',
                          }}
                        >
                          {item.isActive ? <Play size={14} /> : <Pause size={14} />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEdit(item)}
                          title="แก้ไขรายการ"
                          style={{
                            padding: '0.35rem',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-card)',
                            backgroundColor: 'transparent',
                            color: 'var(--text-muted)',
                            cursor: 'pointer',
                          }}
                        >
                          <Edit2 size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="ลบรายการประจำนี้"
                          style={{
                            padding: '0.35rem',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--border-card)',
                            backgroundColor: 'transparent',
                            color: 'var(--color-danger)',
                            cursor: 'pointer',
                          }}
                        >
                          <Trash2 size={14} />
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
    </>
  );
};
