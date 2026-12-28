'use client';

import React, { useRef, useState } from 'react';
import { Database, Download, Upload, AlertTriangle, FileJson, Check } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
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
    <div className="fintech-card" data-testid="backup-restore-card" style={{ padding: '1.35rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', marginBottom: '1rem' }}>
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: '11px',
            backgroundColor: 'var(--color-primary-bg)',
            color: 'var(--color-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Database size={20} aria-hidden="true" />
        </div>
        <div>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600 }}>
            {bi('สำรองและกู้คืนข้อมูลครบชุด (JSON Backup v2)', 'Full Backup & Restore (JSON v2)')}
          </h3>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.1rem' }}>
            {bi(
              'ย้ายเครื่อง เก็บสำรองข้อมูลทั้งหมดทุกหมวด หรือกู้คืนได้ทั้งไฟล์เวอร์ชัน 1 และ 2',
              'Move devices, archive all workspace data, or restore v1 & v2 backup files'
            )}
          </p>
        </div>
      </div>

      {/* v2 Complete Coverage Badges */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.45rem',
          marginBottom: '1.1rem',
        }}
      >
        {coverageItems.map((item) => (
          <span
            key={item.label}
            className="stat-number"
            style={{
              fontSize: '0.75rem',
              padding: '0.25rem 0.65rem',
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
          gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
          gap: '1rem',
        }}
      >
        {/* Export Backup JSON */}
        <div
          style={{
            padding: '1.1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.9rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.92rem' }}>
              <Download size={17} color="var(--color-primary)" aria-hidden="true" />
              <span>{bi('ดาวน์โหลดไฟล์สำรองข้อมูล (v2)', 'Download Backup File (v2)')}</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.35rem', lineHeight: 1.5 }}>
              {bi(
                'ส่งออกครบทุกส่วน ได้แก่ ธุรกรรม หมวดหมู่ งบประมาณ เป้าหมายออม หนี้สิน แผนชีวิต รายการประจำ แผนเงินเดือน และการตั้งค่า',
                'Exports everything: transactions, categories, budgets, savings goals, debts, planner tasks, recurring items, salary plan, and preferences'
              )}
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              exportBackupJson();
            }}
            icon={<FileJson size={16} aria-hidden="true" />}
          >
            {bi('ดาวน์โหลด Backup JSON v2', 'Download Backup JSON v2')}
          </Button>
        </div>

        {/* Restore Backup JSON */}
        <div
          style={{
            padding: '1.1rem',
            borderRadius: '12px',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '0.9rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.92rem' }}>
              <Upload size={17} color="var(--color-primary)" aria-hidden="true" />
              <span>{bi('กู้คืนข้อมูลจากไฟล์ JSON', 'Restore from JSON Backup')}</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: '0.35rem', lineHeight: 1.5 }}>
              {bi(
                'เลือกไฟล์สำรอง JSON (รองรับ v1 และ v2) ระบบตรวจสอบโครงสร้างและกู้คืนแบบ Atomic พร้อมย้อนกลับอัตโนมัติหากไฟล์เสียหาย',
                'Select a JSON backup (v1 or v2). Validated and restored atomically with automatic rollback if corrupted'
              )}
            </p>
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
            size="md"
            onClick={() => {
              SoundSynthesizer.playClickSound();
              fileInputRef.current?.click();
            }}
            icon={<Upload size={16} aria-hidden="true" />}
          >
            {bi('เลือกไฟล์ JSON เพื่อกู้คืน', 'Choose JSON File to Restore')}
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
