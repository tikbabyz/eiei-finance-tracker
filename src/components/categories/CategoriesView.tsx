'use client';

import React from 'react';
import { CategoryList } from './CategoryList';

export const CategoriesView: React.FC = () => {
  return (
    <div className="animate-fade-in" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
      <CategoryList />
    </div>
  );
};

export default CategoriesView;
