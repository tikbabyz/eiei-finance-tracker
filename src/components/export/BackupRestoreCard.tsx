'use client';

import React, { useState, useRef } from 'react';
import { Database, Download, Upload, AlertTriangle, FileJson, Check } from 'lucide-react';
import { useFinance } from '../../context/FinanceContext';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export const BackupRestoreCard: React.FC = () => {
  const { exportBackupJson, restoreBackupJson, transactions, categories } = useFinance();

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

    // Reset input value so same file can be selected again
    e.target.value = '';
  };

  const handleConfirmRestore = async () => {
    if (!pendingJson) return;

    setIsRestoring(true);
    try {
      const ok = await restoreBackupJson(pendingJson);
      if (ok) {
        setIsConfirmModalOpen(false);
        setPendingJson(null);
        setFileName('');
      }
    } finally {
      setIsRestoring(false);
    }
  };

  return (
    <div className="glass-card" style={{ padding: '1.5rem', marginBottom: '1.5rem' }}>
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.625rem',
          marginBottom: '1rem',
        }}
      >
        <div
          style={{
            width: '38px',
            height: '38px',
            borderRadius: 'var(--radius-md)',
            background: 'var(--color-primary-gradient)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
          }}
        >
          <Database size={22} />
        </div>
        <div>
          <h3 style={{ fontSize: '1.15rem', fontWeight: 600 }}>
            สำรองและกู้คืนข้อมูล (JSON Backup & Restore)
          </h3>
          <p style={{ fontSize: '0.8125rem', color: 'var(--text-muted)' }}>
            ถ่ายโอนข้อมูล ย้ายเครื่อง หรือเก็บไฟล์สำรองข้อมูลส่วนบุคคล (US-12)
          </p>
        </div>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '1.25rem',
          marginTop: '1.25rem',
        }}
      >
        {/* Export Backup JSON */}
        <div
          style={{
            padding: '1.25rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.95rem' }}>
              <Download size={18} color="var(--color-primary)" />
              <span>ดาวน์โหลดไฟล์สำรองข้อมูล</span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.35rem', lineHeight: 1.5 }}>
              ส่งออกรายการทั้งหมด ({transactions.length} รายการ) และหมวดหมู่ ({categories.length} หมวดหมู่) เป็นไฟล์ JSON ที่สมบูรณ์
            </p>
          </div>

          <Button
            variant="outline"
            size="md"
            onClick={exportBackupJson}
            icon={<FileJson size={16} />}
          >
            ดาวน์โหลด Backup JSON
          </Button>
        </div>

        {/* Restore Backup JSON */}
        <div
          style={{
            padding: '1.25rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-app)',
            border: '1px solid var(--border-subtle)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: '1rem',
          }}
        >
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, fontSize: '0.95rem' }}>
              <Upload size={18} color="var(--color-primary)" />
              <span>กู้คืนข้อมูลจากไฟล์ JSON</span>
            </div>
            <p style={{ fontSize: '0.8125rem', color: 'var(--text-secondary)', marginTop: '0.35rem', lineHeight: 1.5 }}>
              เลือกไฟล์ JSON ที่สำรองไว้เพื่อนำข้อมูลกลับมาใช้งาน ระบบจะตรวจสอบความถูกต้องของ Schema โดยอัตโนมัติ
            </p>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleFileChange}
          />

          <Button
            variant="secondary"
            size="md"
            onClick={() => fileInputRef.current?.click()}
            icon={<Upload size={16} />}
          >
            เลือกไฟล์ JSON เพื่อกู้คืน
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
            <AlertTriangle size={20} />
            <span>ยืนยันการกู้คืนข้อมูล</span>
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
              ยกเลิก
            </Button>
            <Button
              variant="primary"
              isLoading={isRestoring}
              onClick={handleConfirmRestore}
              icon={<Check size={16} />}
            >
              ยืนยันการเขียนทับข้อมูล
            </Button>
          </>
        }
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            คุณกำลังจะกู้คืนข้อมูลจากไฟล์: <strong>{fileName}</strong>
          </p>
          <div
            style={{
              padding: '0.875rem 1rem',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'var(--color-warning-bg)',
              border: '1px solid rgba(245, 158, 11, 0.3)',
              fontSize: '0.8125rem',
              color: 'var(--text-primary)',
              lineHeight: 1.5,
            }}
          >
            ⚠️ <strong>คำเตือน:</strong> การกู้คืนข้อมูลจะทำการแทนที่ข้อมูลรายการและหมวดหมู่เดิมทั้งหมดด้วยข้อมูลจากไฟล์สำรองนี้ คุณแน่ใจหรือไม่ว่าต้องการดำเนินการต่อ?
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default BackupRestoreCard;
