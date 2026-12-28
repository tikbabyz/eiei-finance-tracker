'use client';

import { useCallback } from 'react';
import { useFinance } from '../context/FinanceContext';
import type { Category } from '../types/category';
import type { AccountBook } from '../types/book';
import {
  pickLang,
  translate,
  translateBookName,
  translateCategoryName,
  type TranslationKey,
} from './translations';
import {
  formatLocalizedDate,
  formatLocalizedMonth,
  formatLocalizedRelativeDate,
  formatLocalizedShortMonth,
} from '../utils/dateUtils';

export function useTranslation() {
  const { locale, setLocale, toggleLocale } = useFinance();

  const isEn = locale === 'en';

  const t = useCallback(
    (key: TranslationKey, params?: Record<string, string | number>) =>
      translate(locale, key, params),
    [locale]
  );

  const bi = useCallback(
    (th: string, en: string) => pickLang(locale, th, en),
    [locale]
  );

  const tCat = useCallback(
    (cat: Pick<Category, 'id' | 'name'> | null | undefined) =>
      translateCategoryName(cat, locale),
    [locale]
  );

  const tBook = useCallback(
    (book: (Pick<AccountBook, 'id' | 'name'> & { isDefault?: boolean }) | null | undefined) =>
      translateBookName(book, locale),
    [locale]
  );

  const formatDate = useCallback(
    (dateStr: string) => formatLocalizedDate(dateStr, locale),
    [locale]
  );

  const formatMonth = useCallback(
    (monthStr: string) => formatLocalizedMonth(monthStr, locale),
    [locale]
  );

  const formatShortMonth = useCallback(
    (monthStr: string) => formatLocalizedShortMonth(monthStr, locale),
    [locale]
  );

  const formatRelativeDate = useCallback(
    (dateStr: string, todayStr?: string) =>
      formatLocalizedRelativeDate(dateStr, locale, todayStr),
    [locale]
  );

  return {
    locale,
    setLocale,
    toggleLocale,
    isEn,
    t,
    bi,
    tCat,
    tBook,
    formatDate,
    formatMonth,
    formatShortMonth,
    formatRelativeDate,
  };
}
