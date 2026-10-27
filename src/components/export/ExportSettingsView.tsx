'use client';

import React from 'react';
import { ExcelExportCard } from './ExcelExportCard';
import { BackupRestoreCard } from './BackupRestoreCard';
import { StorageStatusCard } from './StorageStatusCard';

export const ExportSettingsView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* 1. Multi-Sheet Excel Export Card */}
      <ExcelExportCard />

      {/* 2. JSON Backup & Restore Card */}
      <BackupRestoreCard />

      {/* 3. Storage Health & Data Management Card */}
      <StorageStatusCard />
    </div>
  );
};

export default ExportSettingsView;
