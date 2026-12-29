'use client';

import React, { useRef, useState } from 'react';
import { Database, Download, Upload, AlertTriangle, FileJson, Check } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { InfoTip } from '../ui/InfoTip';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { useTranslation } from '../../i18n/useTranslation';

export const BackupRestoreCard: React.FC = () => {
  const {
    exportBackupJson,
    importBackupJson,
    transactions,
    categories,
    budgets,
    savingsGoals,
    debts,
    plannerTasks,
    recurringTransactions,
    salaryPlan,
  } = useFinance();
  const { bi, locale } = useTranslation();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingJson, setPendingJson] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setPendingJson(content);
        setIsConfirmModalOpen(true);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingJson) return;

    setIsRestoring(true);
    try {
      const ok = await importBackupJson(pendingJson);
      if (ok) {
        SoundSynthesizer.playCoinSound();
        setIsConfirmModalOpen(false);
        setPendingJson(null);
        setFileName('');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  const coverageItems = [
    { label: bi('ธุรกรรม', 'Transactions'), count: `${transactions.length} ${bi('รายการ', 'items')}` },
    { label: bi('หมวดหมู่', 'Categories'), count: `${categories.length} ${bi('หมวด', 'items')}` },
    { label: bi('งบประมาณ', 'Budgets'), count: `${budgets.length} ${bi('เดือน', 'months')}` },
    { label: bi('เป้าหมายออม', 'Savings Goals'), count: `${savingsGoals.length} ${bi('เป้าหมาย', 'goals')}` },
    { label: bi('หนี้สิน/ผ่อนชำระ', 'Debts'), count: `${debts.length} ${bi('รายการ', 'items')}` },
    { label: bi('แผนชีวิตประจำวัน', 'Planner Tasks'), count: `${plannerTasks.length} ${bi('กิจกรรม', 'tasks')}` },
    { label: bi('รายการประจำ', 'Recurring'), count: `${recurringTransactions.length} ${bi('รายการ', 'items')}` },
    {
      label: bi('แผนเงินเดือน', 'Salary Plan'),
      count:
        salaryPlan.baseSalary > 0
          ? `฿${salaryPlan.baseSalary.toLocaleString(locale === 'en' ? 'en-US' : 'th-TH')}`
          : bi('ค่าเริ่มต้น', 'Default'),
    },
  ];

  return (
    <div className="fintech-card" data-testid="backup-restore-card" style={{ padding: '1rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', marginBottom: '0.75rem' }}>
        <div
          style={{
            width: '34px',
            height: '34px',
            borderRadius: '10px',
            backgroundColor: 'var(--color-primary-bg)',
            color: 'var(--color-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Database size={18} aria-hidden="true" />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          <h3 style={{ fontSize: '0.98rem', fontWeight: 700, margin: 0 }}>
            {bi('สำรอง & กู้คืน (JSON v2)', 'Backup & Restore (JSON v2)')}
          </h3>
          <InfoTip
            text={bi(
              'สำรองข้อมูลครบทุกส่วน (ธุรกรรม หมวดหมู่ งบ เป้าออม หนี้ แผนวัน รายการประจำ แผนเงินเดือน) และรองรับกู้คืนทั้ง v1 และ v2 แบบ Atomic',
              'Full workspace backup (transactions, categories, budgets, goals, debts, planner, recurring, salary plan). Supports atomic v1 & v2 restore.'
            )}
          />
        </div>
      </div>

      {/* Compact v2 Coverage Badges */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.35rem',
          marginBottom: '0.85rem',
        }}
      >
        {coverageItems.map((item) => (
          <span
            key={item.label}
            className="stat-number"
            style={{
              fontSize: '0.72rem',
              padding: '0.18rem 0.55rem',
              borderRadius: 'var(--radius-pill)',
              backgroundColor: 'var(--bg-surface-2)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            {item.label}: <strong style={{ color: 'var(--text-primary)' }}>{item.count}</strong>
          </span>
        ))}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))',
          gap: '0.65rem',
        }}
      >
        {/* Export Backup JSON */}
        <div
          style={{
            padding: '0.75rem 0.85rem',
            borderRadius: '11px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.55rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, fontSize: '0.84rem' }}>
            <Download size={15} color="var(--color-primary)" aria-hidden="true" />
            <span>{bi('สำรองข้อมูลครบชุด', 'Export Backup')}</span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              exportBackupJson();
            }}
            icon={<FileJson size={15} aria-hidden="true" />}
          >
            {bi('ดาวน์โหลด JSON v2', 'Download JSON v2')}
          </Button>
        </div>

        {/* Restore Backup JSON */}
        <div
          style={{
            padding: '0.75rem 0.85rem',
            borderRadius: '11px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.55rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 600, fontSize: '0.84rem' }}>
            <Upload size={15} color="var(--color-primary)" aria-hidden="true" />
            <span>{bi('กู้คืนจากไฟล์ (v1 / v2)', 'Restore File (v1 / v2)')}</span>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
            aria-label={bi('เลือกไฟล์สำรองข้อมูล JSON', 'Select JSON backup file')}
          />

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              fileInputRef.current?.click();
            }}
            icon={<Upload size={15} aria-hidden="true" />}
          >
            {bi('เลือกไฟล์ JSON กู้คืน', 'Choose JSON File')}
          </Button>
        </div>
      </div>

      {/* Confirmation Modal before Restoring */}
      <Modal
        isOpen={isConfirmModalOpen}
        onClose={() => {
          setIsConfirmModalOpen(false);
          setPendingJson(null);
        }}
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-warning)' }}>
            <AlertTriangle size={20} aria-hidden="true" />
            <span>{bi('ยืนยันการกู้คืนข้อมูล', 'Confirm Data Restore')}</span>
          </div>
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setIsConfirmModalOpen(false);
                setPendingJson(null);
              }}
              disabled={isRestoring}
            >
              {bi('ยกเลิก', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              isLoading={isRestoring}
              onClick={handleConfirmRestore}
              icon={<Check size={16} aria-hidden="true" />}
            >
              {bi('ยืนยันการเขียนทับข้อมูล', 'Confirm & Overwrite Data')}
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            {bi('คุณกำลังจะกู้คืนข้อมูลจากไฟล์:', 'You are about to restore data from:')}{' '}
            <strong style={{ color: 'var(--text-primary)' }}>{fileName}</strong>
          </p>
          <div
            style={{
              padding: '0.875rem 1rem',
              borderRadius: '10px',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid var(--color-warning-border)',
              fontSize: '0.82rem',
              color: 'var(--text-primary)',
              lineHeight: 1.55,
            }}
          >
            <strong>{bi('คำเตือน:', 'Warning:')}</strong>{' '}
            {bi(
              'การกู้คืนข้อมูลจะแทนที่ข้อมูลเดิมทั้งหมดในทุกส่วน (ธุรกรรม หมวดหมู่ งบประมาณ เป้าหมาย หนี้สิน แผนงาน และรายการประจำ) ด้วยข้อมูลจากไฟล์สำรองนี้ คุณแน่ใจหรือไม่?',
              'Restoring will overwrite all existing data (transactions, categories, budgets, goals, debts, planner tasks, and recurring items) with this backup file. Continue?'
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BackupRestoreCard;
