'use client';

import React from 'react';
import { TransactionForm } from './TransactionForm';
import { TransactionTable } from './TransactionTable';
import { TimeFilterBar } from '../dashboard/TimeFilterBar';

export const TransactionsView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column' }}>
      {/* 1. Transaction Input Form */}
      <TransactionForm />

      {/* 2. Filter Bar */}
      <TimeFilterBar />

      {/* 3. Transaction Data Table */}
      <TransactionTable />
    </div>
  );
};

export default TransactionsView;
