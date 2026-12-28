'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowLeftRight,
  ArrowUpCircle,
  BookOpen,
  Calculator,
  CalendarCheck2,
  Check,
  CreditCard,
  Delete,
  Edit3,
  Plus,
  RotateCcw,
  Sparkles,
  StickyNote,
} from 'lucide-react';
import { QuickAddPreset, useFinance } from '../../context/FinanceContext';
import { TransactionType } from '../../types/transaction';
import { AccountBook, DEFAULT_BOOK_ID } from '../../types/book';
import { DebtItem, getNextUnpaidScheduleItem } from '../../types/debt';
import {
  evaluateCalculatorExpression,
  formatCalculatorDisplay,
  getFrequentCategories,
} from '../../utils/calculatorUtils';
import {
  calculateAccruedInterest,
  calculateDaysSinceDate,
  calculatePaymentSplit,
} from '../../services/analytics/DebtInterestEngine';
import { calculateBookCurrentBalance } from '../../services/analytics/WalletBalanceEngine';
import { INTERNAL_TRANSFER_CATEGORY_IDS } from '../../constants/defaultCategories';
import { Modal } from '../ui/Modal';
import { DateInput } from '../ui/DateInput';
import { CategoryIcon } from '../ui/CategoryIcon';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { getTodayDateString, round2 } from '../../utils/dateUtils';
import { useTranslation } from '../../i18n/useTranslation';

type EntryMode = 'expense' | 'income' | 'transfer' | 'debt';

const MAX_EXPRESSION_LENGTH = 40;
const LONG_PRESS_CLEAR_MS = 450;

function formatNumberTh(value: number): string {
  return new Intl.NumberFormat('th-TH', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

function isOperatorChar(ch: string): boolean {
  return ch === '+' || ch === '-' || ch === '×' || ch === '÷' || ch === '*' || ch === '/';
}

function renderBookIcon(book: AccountBook, size = 14) {
  if (book.icon === 'BookOpen') {
    return <BookOpen size={size} color={book.color} aria-hidden="true" />;
  }
  return <CategoryIcon icon={book.icon} size={size} color={book.color} />;
}

interface CalculatorEntryBodyProps {
  preset: QuickAddPreset | null;
  onClose: () => void;
}

const CalculatorEntryBody: React.FC<CalculatorEntryBodyProps> = ({ preset, onClose }) => {
  const {
    transactions,
    categories,
    books,
    activeBookId,
    debts,
    plannerTasks,
    addTransaction,
    updateTransaction,
    transferBetweenBooks,
    recordDebtPayment,
    logPlannerTaskExpense,
    updatePlannerTask,
    setActiveTab,
  } = useFinance();
  const { bi, tCat, tBook, formatShortMonth } = useTranslation();

  const noteInputId = useId();
  const customInterestInputId = useId();

  const editTx = preset?.editTransaction ?? null;
  const isEditMode = Boolean(editTx);

  const activeDebts = useMemo(
    () => debts.filter((d) => d.isActive && d.remainingBalance > 0),
    [debts]
  );

  const initialMode: EntryMode = useMemo(() => {
    if (editTx) return editTx.type;
    if (preset?.mode) return preset.mode;
    if (preset?.debtId) return 'debt';
    if (preset?.type) return preset.type;
    return 'expense';
  }, [editTx, preset]);

  const initialDebt: DebtItem | null = useMemo(() => {
    if (preset?.debtId) {
      const found = activeDebts.find((d) => d.id === preset.debtId);
      if (found) return found;
    }
    return activeDebts[0] ?? null;
  }, [activeDebts, preset]);

  const [mode, setMode] = useState<EntryMode>(initialMode);
  const [selectedBookId, setSelectedBookId] = useState<string>(() => {
    if (editTx) return editTx.bookId ?? DEFAULT_BOOK_ID;
    if (preset?.bookId && books.some((b) => b.id === preset.bookId)) return preset.bookId;
    if (activeBookId !== 'all' && books.some((b) => b.id === activeBookId)) return activeBookId;
    return DEFAULT_BOOK_ID;
  });
  const [transferToBookId, setTransferToBookId] = useState<string>(() => {
    if (preset?.toBookId && books.some((b) => b.id === preset.toBookId)) return preset.toBookId;
    const fromId =
      preset?.bookId && books.some((b) => b.id === preset.bookId)
        ? preset.bookId
        : activeBookId !== 'all' && books.some((b) => b.id === activeBookId)
          ? activeBookId
          : DEFAULT_BOOK_ID;
    return books.find((b) => b.id !== fromId)?.id ?? '';
  });
  const [categoryId, setCategoryId] = useState<string>(
    () => editTx?.categoryId ?? preset?.categoryId ?? ''
  );
  const [selectedDebtId, setSelectedDebtId] = useState<string>(() => initialDebt?.id ?? '');
  const [targetMonth, setTargetMonth] = useState<string>(() => {
    if (initialMode === 'debt' && initialDebt && initialDebt.paymentMode === 'variable') {
      return getNextUnpaidScheduleItem(initialDebt)?.month ?? '';
    }
    return '';
  });
  const [expression, setExpression] = useState<string>(() => {
    if (editTx) return String(editTx.amount);
    if (preset?.amount !== undefined && preset.amount > 0) return String(preset.amount);
    if (initialMode === 'debt' && initialDebt) {
      if (initialDebt.paymentMode === 'variable') {
        const nextItem = getNextUnpaidScheduleItem(initialDebt);
        if (nextItem && nextItem.amount > 0) return String(round2(nextItem.amount));
      } else if (initialDebt.monthlyPayment > 0) {
        return String(round2(initialDebt.monthlyPayment));
      }
    }
    return '';
  });
  const [date, setDate] = useState<string>(
    () => editTx?.date || preset?.date || getTodayDateString()
  );
  const [description, setDescription] = useState<string>(
    () => editTx?.description ?? preset?.description ?? ''
  );
  const [isEditingInterest, setIsEditingInterest] = useState(false);
  const [customInterestInput, setCustomInterestInput] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [rapidSavedCount, setRapidSavedCount] = useState(0);

  const backspaceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  const txType: TransactionType = mode === 'income' ? 'income' : 'expense';

  const effectiveBookId = useMemo(() => {
    if (books.some((b) => b.id === selectedBookId)) return selectedBookId;
    return books[0]?.id ?? DEFAULT_BOOK_ID;
  }, [books, selectedBookId]);

  const effectiveTransferToBookId = useMemo(() => {
    if (
      transferToBookId &&
      transferToBookId !== effectiveBookId &&
      books.some((b) => b.id === transferToBookId)
    ) {
      return transferToBookId;
    }
    return books.find((b) => b.id !== effectiveBookId)?.id ?? '';
  }, [books, effectiveBookId, transferToBookId]);

  const matchingCategories = useMemo(
    () =>
      categories.filter(
        (c) => c.type === txType && !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)
      ),
    [categories, txType]
  );

  const frequentCategories = useMemo(
    () =>
      getFrequentCategories(transactions, categories, txType, 6).filter(
        (c) => !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)
      ),
    [transactions, categories, txType]
  );

  const effectiveCategoryId = useMemo(() => {
    if (matchingCategories.some((c) => c.id === categoryId)) {
      return categoryId;
    }
    return frequentCategories[0]?.id ?? matchingCategories[0]?.id ?? '';
  }, [matchingCategories, frequentCategories, categoryId]);

  const effectiveDebt = useMemo(() => {
    if (activeDebts.length === 0) return null;
    return activeDebts.find((d) => d.id === selectedDebtId) ?? activeDebts[0];
  }, [activeDebts, selectedDebtId]);

  const unpaidScheduleItems = useMemo(() => {
    if (!effectiveDebt || effectiveDebt.paymentMode !== 'variable') return [];
    return [...(effectiveDebt.monthlySchedule ?? [])]
      .filter((item) => !item.isPaid && item.amount > 0)
      .sort((a, b) => a.month.localeCompare(b.month));
  }, [effectiveDebt]);

  const effectiveTargetMonth = useMemo(() => {
    if (!effectiveDebt || effectiveDebt.paymentMode !== 'variable') return '';
    if (unpaidScheduleItems.some((item) => item.month === targetMonth)) {
      return targetMonth;
    }
    return unpaidScheduleItems[0]?.month ?? '';
  }, [effectiveDebt, unpaidScheduleItems, targetMonth]);

  const linkedTask = useMemo(
    () =>
      !isEditMode && preset?.linkedTaskId
        ? plannerTasks.find((t) => t.id === preset.linkedTaskId) ?? null
        : null,
    [isEditMode, preset, plannerTasks]
  );

  const evalResult = useMemo(() => evaluateCalculatorExpression(expression), [expression]);
  const formattedExpression = useMemo(() => formatCalculatorDisplay(expression), [expression]);

  const parsedCustomInterest = useMemo(() => {
    const trimmed = customInterestInput.trim();
    if (!trimmed) return undefined;
    const parsed = Number.parseFloat(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) return undefined;
    return round2(parsed);
  }, [customInterestInput]);

  const debtSplitPreview = useMemo(() => {
    if (mode !== 'debt' || !effectiveDebt) return null;
    const days = calculateDaysSinceDate(effectiveDebt.lastPaymentDate, date);
    const autoAccrued = effectiveDebt.isZeroPercent
      ? 0
      : calculateAccruedInterest(effectiveDebt.remainingBalance, effectiveDebt.interestRateAPR, days);
    const paidAmount =
      evalResult.value !== null && evalResult.value > 0 ? round2(evalResult.value) : 0;
    const split = calculatePaymentSplit(
      effectiveDebt.remainingBalance,
      effectiveDebt.interestRateAPR,
      paidAmount,
      {
        days,
        isZeroPercent: effectiveDebt.isZeroPercent,
        ...(parsedCustomInterest !== undefined ? { customInterest: parsedCustomInterest } : {}),
      }
    );
    return { days, autoAccrued, split };
  }, [mode, effectiveDebt, date, evalResult.value, parsedCustomInterest]);

  const selectDebtAndPrefill = useCallback((debt: DebtItem, forcePrefill = true) => {
    setSelectedDebtId(debt.id);
    setCustomInterestInput('');
    setIsEditingInterest(false);
    setErrorMsg(null);

    if (debt.paymentMode === 'variable') {
      const nextItem = getNextUnpaidScheduleItem(debt);
      setTargetMonth(nextItem?.month ?? '');
      if (forcePrefill && nextItem && nextItem.amount > 0) {
        setExpression(String(round2(nextItem.amount)));
      }
    } else {
      setTargetMonth('');
      if (forcePrefill && debt.monthlyPayment > 0) {
        setExpression(String(round2(debt.monthlyPayment)));
      }
    }
  }, []);

  const handleModeChange = useCallback(
    (nextMode: EntryMode) => {
      if (mode === nextMode) return;
      if (isEditMode && (nextMode === 'debt' || nextMode === 'transfer')) return;
      SoundSynthesizer.playClickSound();
      setMode(nextMode);
      setErrorMsg(null);

      if (nextMode === 'debt') {
        const targetDebt = effectiveDebt ?? activeDebts[0] ?? null;
        if (targetDebt) {
          selectDebtAndPrefill(targetDebt, expression.trim() === '');
        }
      } else if (nextMode === 'expense' || nextMode === 'income') {
        const nextMatching = categories.filter(
          (c) => c.type === nextMode && !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)
        );
        const nextFreq = getFrequentCategories(transactions, categories, nextMode, 1).filter(
          (c) => !INTERNAL_TRANSFER_CATEGORY_IDS.has(c.id)
        );
        setCategoryId(nextFreq[0]?.id ?? nextMatching[0]?.id ?? '');
      }
    },
    [mode, isEditMode, effectiveDebt, activeDebts, selectDebtAndPrefill, expression, categories, transactions]
  );

  // Calculator keypad input helpers
  const appendDigit = useCallback((digit: string) => {
    SoundSynthesizer.playClickSound();
    setErrorMsg(null);
    setExpression((prev) => {
      if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
      // Avoid leading zero duplicates within current number token (e.g. "0" -> "5", "10+0" -> "10+5")
      const lastOpIdx = Math.max(
        prev.lastIndexOf('+'),
        prev.lastIndexOf('-'),
        prev.lastIndexOf('×'),
        prev.lastIndexOf('÷'),
        prev.lastIndexOf('*'),
        prev.lastIndexOf('/')
      );
      const currentSegment = prev.slice(lastOpIdx + 1);
      if (currentSegment === '0') {
        return `${prev.slice(0, lastOpIdx + 1)}${digit}`;
      }
      return `${prev}${digit}`;
    });
  }, []);

  const appendDecimal = useCallback(() => {
    SoundSynthesizer.playClickSound();
    setErrorMsg(null);
    setExpression((prev) => {
      if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
      const lastOpIdx = Math.max(
        prev.lastIndexOf('+'),
        prev.lastIndexOf('-'),
        prev.lastIndexOf('×'),
        prev.lastIndexOf('÷'),
        prev.lastIndexOf('*'),
        prev.lastIndexOf('/')
      );
      const currentSegment = prev.slice(lastOpIdx + 1);
      if (currentSegment.includes('.')) return prev;
      if (currentSegment.length === 0) return `${prev}0.`;
      return `${prev}.`;
    });
  }, []);

  const appendOperator = useCallback((op: '+' | '-' | '×' | '÷') => {
    SoundSynthesizer.playClickSound();
    setErrorMsg(null);
    setExpression((prev) => {
      if (!prev) return prev;
      const lastChar = prev[prev.length - 1];
      if (isOperatorChar(lastChar)) {
        return `${prev.slice(0, -1)}${op}`;
      }
      if (lastChar === '.') {
        return `${prev.slice(0, -1)}${op}`;
      }
      if (prev.length >= MAX_EXPRESSION_LENGTH) return prev;
      return `${prev}${op}`;
    });
  }, []);

  const handleBackspace = useCallback(() => {
    SoundSynthesizer.playClickSound();
    setErrorMsg(null);
    setExpression((prev) => prev.slice(0, -1));
  }, []);

  const handleClearExpression = useCallback(() => {
    SoundSynthesizer.playClickSound();
    setErrorMsg(null);
    setExpression('');
  }, []);

  const handleEvaluate = useCallback(() => {
    SoundSynthesizer.playClickSound();
    const res = evaluateCalculatorExpression(expression);
    if (res.error) {
      setErrorMsg(res.error);
      return;
    }
    if (res.value !== null) {
      setExpression(String(res.value));
      setErrorMsg(null);
    }
  }, [expression]);

  const handleSave = useCallback(
    async (keepOpen: boolean): Promise<boolean> => {
      if (isSubmitting) return false;
      setErrorMsg(null);

      const currentEval = evaluateCalculatorExpression(expression);
      if (currentEval.error) {
        setErrorMsg(currentEval.error);
        return false;
      }

      if (
        currentEval.value === null ||
        !Number.isFinite(currentEval.value) ||
        currentEval.value <= 0
      ) {
        setErrorMsg(bi('กรุณาระบุจำนวนเงินที่มากกว่า 0 บาท', 'Please enter an amount greater than 0'));
        return false;
      }

      if (currentEval.value > 999999999.99) {
        setErrorMsg(bi('จำนวนเงินต้องไม่เกิน 999,999,999.99 บาท', 'Amount must not exceed 999,999,999.99'));
        return false;
      }

      if (!date) {
        setErrorMsg(bi('กรุณาระบุวันที่', 'Please select a date'));
        return false;
      }

      const finalAmount = round2(currentEval.value);
      setIsSubmitting(true);

      try {
        let ok = false;

        if (isEditMode && editTx) {
          if (!effectiveCategoryId) {
            setErrorMsg(bi('กรุณาเลือกหมวดหมู่', 'Please select a category'));
            return false;
          }
          ok = await updateTransaction(editTx.id, {
            type: txType,
            amount: finalAmount,
            categoryId: effectiveCategoryId,
            date,
            description: description.trim(),
            bookId: effectiveBookId,
          });
          if (ok) {
            SoundSynthesizer.playClickSound();
            onClose();
          }
          return ok;
        }

        if (mode === 'transfer') {
          if (books.length < 2 || !effectiveTransferToBookId || effectiveTransferToBookId === effectiveBookId) {
            setErrorMsg(
              bi(
                'กรุณาเลือกสมุดต้นทางและสมุดปลายทางที่แตกต่างกัน (ต้องมีอย่างน้อย 2 สมุด)',
                'Please select two different account books to transfer between'
              )
            );
            return false;
          }
          ok = await transferBetweenBooks({
            fromBookId: effectiveBookId,
            toBookId: effectiveTransferToBookId,
            amount: finalAmount,
            date,
            description: description.trim(),
          });
          if (ok) {
            SoundSynthesizer.playCoinSound();
            if (keepOpen) {
              setExpression('');
              setDescription('');
              setRapidSavedCount((c) => c + 1);
            } else {
              onClose();
            }
          }
          return ok;
        }

        if (mode === 'debt') {
          if (!effectiveDebt) {
            setErrorMsg(bi('กรุณาเลือกรายการหนี้สินหรือบัตรที่ต้องการชำระ', 'Please select a debt or card to pay'));
            return false;
          }
          ok = await recordDebtPayment(effectiveDebt.id, finalAmount, true, {
            ...(effectiveTargetMonth ? { targetMonth: effectiveTargetMonth } : {}),
            ...(parsedCustomInterest !== undefined ? { interestPaid: parsedCustomInterest } : {}),
            paymentDate: date,
            ...(description.trim() ? { note: description.trim().slice(0, 120) } : {}),
            useInterestSplit: true,
          });
          if (ok) {
            SoundSynthesizer.playCoinSound();
            if (keepOpen) {
              setExpression('');
              setDescription('');
              setCustomInterestInput('');
              setIsEditingInterest(false);
              setRapidSavedCount((c) => c + 1);
            } else {
              onClose();
            }
          }
          return ok;
        }

        // Expense or Income Add Mode
        if (!effectiveCategoryId) {
          setErrorMsg(bi('กรุณาเลือกหมวดหมู่', 'Please select a category'));
          return false;
        }

        const defaultActiveBookId = activeBookId !== 'all' ? activeBookId : DEFAULT_BOOK_ID;
        if (
          linkedTask &&
          !linkedTask.linkedTransactionId &&
          txType === 'expense' &&
          linkedTask.estimatedCost !== undefined &&
          Math.abs(round2(linkedTask.estimatedCost) - finalAmount) < 0.01 &&
          date === linkedTask.date &&
          (!description.trim() || description.trim() === linkedTask.title) &&
          effectiveBookId === defaultActiveBookId
        ) {
          ok = await logPlannerTaskExpense(linkedTask.id, effectiveCategoryId);
        } else {
          ok = await addTransaction({
            type: txType,
            amount: finalAmount,
            categoryId: effectiveCategoryId,
            date,
            description: description.trim(),
            bookId: effectiveBookId,
          });

          if (ok && linkedTask && !linkedTask.isCompleted) {
            await updatePlannerTask(linkedTask.id, {
              isCompleted: true,
              estimatedCost: finalAmount,
              linkedCategoryId: effectiveCategoryId,
            });
          }
        }

        if (ok) {
          SoundSynthesizer.playCoinSound();
          if (keepOpen) {
            setExpression('');
            setDescription('');
            setRapidSavedCount((c) => c + 1);
          } else {
            onClose();
          }
        }
        return ok;
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      expression,
      date,
      isEditMode,
      editTx,
      effectiveCategoryId,
      updateTransaction,
      txType,
      description,
      effectiveBookId,
      onClose,
      mode,
      books.length,
      effectiveTransferToBookId,
      transferBetweenBooks,
      effectiveDebt,
      recordDebtPayment,
      effectiveTargetMonth,
      parsedCustomInterest,
      activeBookId,
      linkedTask,
      logPlannerTaskExpense,
      addTransaction,
      updatePlannerTask,
      bi,
    ]
  );

  // Full desktop keyboard support when focus is not inside an editable field
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => {});

  useEffect(() => {
    keyHandlerRef.current = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const activeEl = document.activeElement;
      if (activeEl instanceof HTMLElement) {
        const tag = activeEl.tagName.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || activeEl.isContentEditable) {
          return;
        }
      }

      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        appendDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        appendOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        appendOperator('-');
      } else if (e.key === '*' || e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        appendOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        appendOperator('÷');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Delete' || e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        handleClearExpression();
      } else if (e.key === '=') {
        e.preventDefault();
        handleEvaluate();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (evalResult.isExpression && !evalResult.error && evalResult.value !== null) {
          handleEvaluate();
        } else {
          void handleSave(false);
        }
      }
    };
  }, [
    appendDigit,
    appendDecimal,
    appendOperator,
    handleBackspace,
    handleClearExpression,
    handleEvaluate,
    evalResult.isExpression,
    evalResult.error,
    evalResult.value,
    handleSave,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      keyHandlerRef.current(e);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (backspaceTimerRef.current) {
        clearTimeout(backspaceTimerRef.current);
        backspaceTimerRef.current = null;
      }
    };
  }, []);

  const accentColor =
    mode === 'income'
      ? 'var(--color-income)'
      : mode === 'transfer'
        ? 'var(--color-info)'
        : mode === 'debt'
          ? 'var(--accent-primary)'
          : 'var(--color-expense)';

  const startBackspacePress = () => {
    longPressTriggeredRef.current = false;
    if (backspaceTimerRef.current) clearTimeout(backspaceTimerRef.current);
    backspaceTimerRef.current = setTimeout(() => {
      longPressTriggeredRef.current = true;
      handleClearExpression();
    }, LONG_PRESS_CLEAR_MS);
  };

  const endBackspacePress = () => {
    if (backspaceTimerRef.current) {
      clearTimeout(backspaceTimerRef.current);
      backspaceTimerRef.current = null;
    }
  };

  const canSave =
    !isSubmitting &&
    !evalResult.error &&
    evalResult.value !== null &&
    evalResult.value > 0 &&
    (mode !== 'debt' || Boolean(effectiveDebt)) &&
    (mode !== 'transfer' || (books.length >= 2 && Boolean(effectiveTransferToBookId)));

  const showEvaluateBtn =
    evalResult.isExpression && !evalResult.error && evalResult.value !== null;

  const keypadRows: Array<
    Array<{
      label: string;
      kind: 'op' | 'num' | 'backspace';
      ariaLabel: string;
      onPress: () => void;
    }>
  > = [
    [
      { label: '×', kind: 'op', ariaLabel: bi('คูณ', 'Multiply'), onPress: () => appendOperator('×') },
      { label: '7', kind: 'num', ariaLabel: '7', onPress: () => appendDigit('7') },
      { label: '8', kind: 'num', ariaLabel: '8', onPress: () => appendDigit('8') },
      { label: '9', kind: 'num', ariaLabel: '9', onPress: () => appendDigit('9') },
    ],
    [
      { label: '÷', kind: 'op', ariaLabel: bi('หาร', 'Divide'), onPress: () => appendOperator('÷') },
      { label: '4', kind: 'num', ariaLabel: '4', onPress: () => appendDigit('4') },
      { label: '5', kind: 'num', ariaLabel: '5', onPress: () => appendDigit('5') },
      { label: '6', kind: 'num', ariaLabel: '6', onPress: () => appendDigit('6') },
    ],
    [
      { label: '-', kind: 'op', ariaLabel: bi('ลบ', 'Subtract'), onPress: () => appendOperator('-') },
      { label: '1', kind: 'num', ariaLabel: '1', onPress: () => appendDigit('1') },
      { label: '2', kind: 'num', ariaLabel: '2', onPress: () => appendDigit('2') },
      { label: '3', kind: 'num', ariaLabel: '3', onPress: () => appendDigit('3') },
    ],
    [
      { label: '+', kind: 'op', ariaLabel: bi('บวก', 'Add'), onPress: () => appendOperator('+') },
      { label: '.', kind: 'num', ariaLabel: bi('จุดทศนิยม', 'Decimal point'), onPress: appendDecimal },
      { label: '0', kind: 'num', ariaLabel: '0', onPress: () => appendDigit('0') },
      {
        label: '⌫',
        kind: 'backspace',
        ariaLabel: bi('ลบตัวอักษรล่าสุด (กดค้างเพื่อล้าง)', 'Backspace (hold to clear)'),
        onPress: handleBackspace,
      },
    ],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
      {/* Linked Planner Task Info */}
      {linkedTask && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            padding: '0.5rem 0.8rem',
            borderRadius: '12px',
            backgroundColor: 'var(--accent-primary-soft)',
            border: '1px solid var(--accent-primary-border)',
            fontSize: '0.78rem',
            color: 'var(--text-primary)',
          }}
        >
          <CalendarCheck2
            size={15}
            color="var(--accent-primary)"
            style={{ flexShrink: 0 }}
            aria-hidden="true"
          />
          <span>
            {bi('เชื่อมโยงกับแผนงาน:', 'Linked task:')} <strong>{linkedTask.title}</strong>{' '}
            {bi('(จะทำเครื่องหมายเสร็จสิ้นอัตโนมัติ)', '(will be marked completed automatically)')}
          </span>
        </div>
      )}

      {/* Top Bar: 4-Mode Segmented Pill (2-Mode when editing) */}
      <div
        role="group"
        aria-label={bi('เลือกโหมดบันทึกรายการ', 'Select entry mode')}
        style={{
          display: 'grid',
          gridTemplateColumns: isEditMode ? 'repeat(2, minmax(0, 1fr))' : 'repeat(4, minmax(0, 1fr))',
          gap: '0.28rem',
          padding: '0.26rem',
          borderRadius: '14px',
          backgroundColor: 'var(--bg-surface-2)',
          border: '1px solid var(--border-subtle)',
        }}
      >
        <button
          type="button"
          aria-pressed={mode === 'expense'}
          onClick={() => handleModeChange('expense')}
          data-testid="quick-add-type-expense"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.38rem',
            padding: '0.52rem 0.55rem',
            borderRadius: '10px',
            fontSize: '0.85rem',
            fontWeight: 600,
            backgroundColor: mode === 'expense' ? 'var(--color-expense)' : 'transparent',
            color: mode === 'expense' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            boxShadow: mode === 'expense' ? 'var(--shadow-xs)' : 'none',
            transition: 'background-color 0.14s ease, color 0.14s ease',
          }}
        >
          <ArrowDownCircle size={15} aria-hidden="true" />
          <span>{bi('รายจ่าย', 'Expense')}</span>
        </button>

        <button
          type="button"
          aria-pressed={mode === 'income'}
          onClick={() => handleModeChange('income')}
          data-testid="quick-add-type-income"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.38rem',
            padding: '0.52rem 0.55rem',
            borderRadius: '10px',
            fontSize: '0.85rem',
            fontWeight: 600,
            backgroundColor: mode === 'income' ? 'var(--color-income)' : 'transparent',
            color: mode === 'income' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
            boxShadow: mode === 'income' ? 'var(--shadow-xs)' : 'none',
            transition: 'background-color 0.14s ease, color 0.14s ease',
          }}
        >
          <ArrowUpCircle size={15} aria-hidden="true" />
          <span>{bi('รายรับ', 'Income')}</span>
        </button>

        {!isEditMode && (
          <button
            type="button"
            aria-pressed={mode === 'transfer'}
            onClick={() => handleModeChange('transfer')}
            data-testid="quick-add-type-transfer"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              padding: '0.52rem 0.35rem',
              borderRadius: '10px',
              fontSize: '0.8rem',
              fontWeight: 600,
              backgroundColor: mode === 'transfer' ? 'var(--color-info)' : 'transparent',
              color: mode === 'transfer' ? '#ffffff' : 'var(--text-secondary)',
              boxShadow: mode === 'transfer' ? 'var(--shadow-xs)' : 'none',
              transition: 'background-color 0.14s ease, color 0.14s ease',
            }}
          >
            <ArrowLeftRight size={14} aria-hidden="true" />
            <span>{bi('โอนสมุด', 'Transfer')}</span>
          </button>
        )}

        {!isEditMode && (
          <button
            type="button"
            aria-pressed={mode === 'debt'}
            onClick={() => handleModeChange('debt')}
            data-testid="quick-add-type-debt"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.3rem',
              padding: '0.52rem 0.35rem',
              borderRadius: '10px',
              fontSize: '0.8rem',
              fontWeight: 600,
              background: mode === 'debt' ? 'var(--color-primary-gradient)' : 'transparent',
              color: mode === 'debt' ? 'var(--text-on-primary)' : 'var(--text-secondary)',
              boxShadow: mode === 'debt' ? 'var(--shadow-xs)' : 'none',
              transition: 'background-color 0.14s ease, color 0.14s ease',
            }}
          >
            <CreditCard size={14} aria-hidden="true" />
            <span>{bi('จ่ายหนี้', 'Debt')}</span>
          </button>
        )}
      </div>

      {/* Book Selector Pill Strip (expense/income mode when books.length > 1) */}
      {mode !== 'debt' && mode !== 'transfer' && books.length > 1 && (
        <div
          role="group"
          aria-label={bi('เลือกสมุดบัญชี', 'Select account book')}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.38rem',
            overflowX: 'auto',
            paddingBottom: '0.1rem',
          }}
        >
          <span
            style={{
              fontSize: '0.73rem',
              fontWeight: 600,
              color: 'var(--text-muted)',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}
          >
            {bi('สมุด:', 'Book:')}
          </span>
          {books.map((book) => {
            const isSelected = effectiveBookId === book.id;
            return (
              <button
                key={book.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  setSelectedBookId(book.id);
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.28rem 0.65rem',
                  borderRadius: 'var(--radius-pill)',
                  fontSize: '0.76rem',
                  fontWeight: isSelected ? 600 : 500,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  backgroundColor: isSelected
                    ? `color-mix(in srgb, ${book.color} 16%, transparent)`
                    : 'var(--bg-surface-2)',
                  border: isSelected
                    ? `1.5px solid ${book.color}`
                    : '1px solid var(--border-subtle)',
                  color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)',
                  transition: 'border-color 0.14s ease, background-color 0.14s ease',
                }}
              >
                {renderBookIcon(book, 13)}
                <span>{tBook(book)}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* BODY: Book Transfer Picker vs Expense/Income Category Picker vs Debt Picker */}
      {mode === 'transfer' ? (
        <div
          data-testid="calculator-transfer-panel"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.68rem',
            padding: '0.78rem 0.88rem',
            borderRadius: 'var(--radius-md)',
            backgroundColor: 'var(--bg-surface-2)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          {books.length < 2 ? (
            <div style={{ textAlign: 'center', padding: '0.65rem 0.4rem', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              {bi(
                'ต้องมีสมุดบัญชีอย่างน้อย 2 สมุดจึงจะโอนเงินข้ามสมุดได้ — สร้างสมุดเพิ่มได้ที่หน้าภาพรวมครับ',
                'Create at least 2 account books on Dashboard to transfer funds between books'
              )}
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                  {bi('จากสมุด (ต้นทาง)', 'From Book')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    const prevFrom = effectiveBookId;
                    const prevTo = effectiveTransferToBookId;
                    if (prevTo) {
                      setSelectedBookId(prevTo);
                      setTransferToBookId(prevFrom);
                    }
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.25rem',
                    padding: '0.2rem 0.56rem',
                    borderRadius: 'var(--radius-pill)',
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    backgroundColor: 'var(--color-info-bg)',
                    color: 'var(--color-info)',
                    border: '1px solid var(--color-info-border)',
                  }}
                >
                  <ArrowLeftRight size={12} aria-hidden="true" />
                  <span>{bi('สลับฝั่ง', 'Swap')}</span>
                </button>
              </div>

              <div className="no-scrollbar" style={{ display: 'flex', gap: '0.38rem', overflowX: 'auto' }}>
                {books.map((book) => {
                  const isSelected = effectiveBookId === book.id;
                  const bal = calculateBookCurrentBalance(transactions, book);
                  return (
                    <button
                      key={`from-${book.id}`}
                      type="button"
                      onClick={() => {
                        SoundSynthesizer.playClickSound();
                        setSelectedBookId(book.id);
                        if (transferToBookId === book.id) {
                          setTransferToBookId(books.find((b) => b.id !== book.id)?.id ?? '');
                        }
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.32rem',
                        padding: '0.34rem 0.68rem',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '0.76rem',
                        fontWeight: isSelected ? 700 : 500,
                        backgroundColor: isSelected ? `${book.color}22` : 'var(--bg-card)',
                        border: isSelected ? `1.5px solid ${book.color}` : '1px solid var(--border-color)',
                        color: isSelected ? book.color : 'var(--text-secondary)',
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                      }}
                    >
                      {renderBookIcon(book, 13)}
                      <span>{tBook(book)}</span>
                      <span className="stat-number" style={{ fontSize: '0.68rem', opacity: 0.78 }}>
                        (฿{Math.round(bal).toLocaleString('th-TH')})
                      </span>
                    </button>
                  );
                })}
              </div>

              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                {bi('ไปสมุด (ปลายทาง)', 'To Book')}
              </span>
              <div className="no-scrollbar" style={{ display: 'flex', gap: '0.38rem', overflowX: 'auto' }}>
                {books
                  .filter((book) => book.id !== effectiveBookId)
                  .map((book) => {
                    const isSelected = effectiveTransferToBookId === book.id;
                    const bal = calculateBookCurrentBalance(transactions, book);
                    return (
                      <button
                        key={`to-${book.id}`}
                        type="button"
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          setTransferToBookId(book.id);
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '0.32rem',
                          padding: '0.34rem 0.68rem',
                          borderRadius: 'var(--radius-pill)',
                          fontSize: '0.76rem',
                          fontWeight: isSelected ? 700 : 500,
                          backgroundColor: isSelected ? `${book.color}22` : 'var(--bg-card)',
                          border: isSelected ? `1.5px solid ${book.color}` : '1px solid var(--border-color)',
                          color: isSelected ? book.color : 'var(--text-secondary)',
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                        }}
                      >
                        {renderBookIcon(book, 13)}
                        <span>{tBook(book)}</span>
                        <span className="stat-number" style={{ fontSize: '0.68rem', opacity: 0.78 }}>
                          (฿{Math.round(bal).toLocaleString('th-TH')})
                        </span>
                      </button>
                    );
                  })}
              </div>

              <p style={{ fontSize: '0.71rem', color: 'var(--text-muted)', margin: 0 }}>
                {bi(
                  'การโอนระหว่างสมุดจะปรับยอดเงินทั้ง 2 สมุดทันที โดยไม่นับเป็นรายรับหรือรายจ่ายในกราฟรวม',
                  'Transfers adjust both books immediately without inflating overall income or expense charts'
                )}
              </p>
            </>
          )}
        </div>
      ) : mode !== 'debt' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {/* Smart Frequent Categories Strip */}
          {frequentCategories.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.32rem' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.73rem',
                  fontWeight: 600,
                  color: 'var(--text-muted)',
                }}
              >
                <Sparkles size={13} color="var(--accent-primary)" aria-hidden="true" />
                <span>{bi('หมวดหมู่ที่ใช้บ่อย', 'Frequent Categories')}</span>
              </div>
              <div
                role="group"
                aria-label={bi('หมวดหมู่ที่ใช้บ่อย', 'Frequent Categories')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  overflowX: 'auto',
                  paddingBottom: '0.15rem',
                }}
              >
                {frequentCategories.map((cat) => {
                  const isSelected = effectiveCategoryId === cat.id;
                  return (
                    <button
                      key={`freq-${cat.id}`}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        SoundSynthesizer.playClickSound();
                        setCategoryId(cat.id);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.32rem',
                        padding: '0.3rem 0.65rem',
                        borderRadius: 'var(--radius-pill)',
                        fontSize: '0.76rem',
                        fontWeight: isSelected ? 600 : 500,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        backgroundColor: isSelected
                          ? 'var(--accent-primary-soft)'
                          : 'var(--bg-surface-2)',
                        border: isSelected
                          ? '1.5px solid var(--accent-primary)'
                          : '1px solid var(--border-subtle)',
                        color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                        transition: 'border-color 0.14s ease, background-color 0.14s ease',
                      }}
                    >
                      <CategoryIcon icon={cat.icon} size={13} color={cat.color} />
                      <span>{tCat(cat)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4-Column Visual Category Icon Grid */}
          <div
            role="group"
            aria-label={bi('เลือกหมวดหมู่', 'Select category')}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
              gap: '0.45rem',
              maxHeight: '192px',
              overflowY: 'auto',
              padding: '0.15rem',
            }}
          >
            {matchingCategories.map((cat) => {
              const isSelected = effectiveCategoryId === cat.id;
              const catLabel = tCat(cat);
              return (
                <button
                  key={cat.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    SoundSynthesizer.playClickSound();
                    setCategoryId(cat.id);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.32rem',
                    padding: '0.52rem 0.35rem',
                    borderRadius: '14px',
                    backgroundColor: isSelected
                      ? 'var(--accent-primary-soft)'
                      : 'var(--bg-surface-2)',
                    border: isSelected
                      ? '1.5px solid var(--accent-primary)'
                      : '1px solid var(--border-subtle)',
                    boxShadow: isSelected ? 'var(--shadow-xs)' : 'none',
                    color: 'var(--text-primary)',
                    transition:
                      'border-color 0.14s ease, background-color 0.14s ease, transform 0.1s ease',
                    minHeight: '66px',
                  }}
                >
                  <span
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '10px',
                      backgroundColor: `color-mix(in srgb, ${cat.color} 18%, var(--bg-card))`,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <CategoryIcon icon={cat.icon} size={17} color={cat.color} />
                  </span>
                  <span
                    style={{
                      fontSize: '0.73rem',
                      fontWeight: isSelected ? 700 : 500,
                      color: isSelected ? 'var(--accent-primary)' : 'var(--text-primary)',
                      maxWidth: '100%',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      textAlign: 'center',
                    }}
                    title={catLabel}
                  >
                    {catLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* BODY: Debt / Card Payment Mode */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
          {activeDebts.length === 0 ? (
            <div
              style={{
                padding: '1.25rem 1rem',
                borderRadius: '16px',
                backgroundColor: 'var(--bg-surface-2)',
                border: '1px dashed var(--border-color)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: '0.6rem',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  width: '40px',
                  height: '40px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--accent-primary-soft)',
                  color: 'var(--accent-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CreditCard size={20} aria-hidden="true" />
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', margin: 0 }}>
                {bi('ยังไม่มีรายการหนี้สินหรือบัตรเครดิตที่มียอดค้างชำระ', 'No active debts or credit cards with remaining balances')}
              </p>
              <button
                type="button"
                onClick={() => {
                  SoundSynthesizer.playClickSound();
                  onClose();
                  setActiveTab('advisor');
                }}
                style={{
                  padding: '0.45rem 0.95rem',
                  borderRadius: 'var(--radius-pill)',
                  background: 'var(--color-primary-gradient)',
                  color: 'var(--text-on-primary)',
                  fontSize: '0.82rem',
                  fontWeight: 600,
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                {bi('ไปเพิ่มหนี้สิน →', 'Add Debt →')}
              </button>
            </div>
          ) : (
            <>
              {/* Selectable Debt Cards */}
              <div
                role="group"
                aria-label={bi('เลือกรายการหนี้สินหรือบัตรที่ต้องการจ่าย', 'Select debt or card to pay')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  maxHeight: '148px',
                  overflowY: 'auto',
                  padding: '0.1rem',
                }}
              >
                {activeDebts.map((debt) => {
                  const isSelected = effectiveDebt?.id === debt.id;
                  const nextUnpaid =
                    debt.paymentMode === 'variable' ? getNextUnpaidScheduleItem(debt) : undefined;
                  const aprLabel =
                    debt.isZeroPercent || debt.interestRateAPR === 0
                      ? '0%'
                      : `${debt.interestRateAPR}${bi('%/ปี', '% APR')}`;

                  return (
                    <button
                      key={debt.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        SoundSynthesizer.playClickSound();
                        selectDebtAndPrefill(debt, true);
                      }}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.65rem',
                        padding: '0.58rem 0.78rem',
                        borderRadius: '13px',
                        textAlign: 'left',
                        backgroundColor: isSelected
                          ? 'var(--accent-primary-soft)'
                          : 'var(--bg-surface-2)',
                        border: isSelected
                          ? '1.5px solid var(--accent-primary)'
                          : '1px solid var(--border-subtle)',
                        transition: 'border-color 0.14s ease, background-color 0.14s ease',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            flexWrap: 'wrap',
                          }}
                        >
                          <span
                            style={{
                              fontSize: '0.84rem',
                              fontWeight: 700,
                              color: 'var(--text-primary)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {debt.name}
                          </span>
                          <span
                            className="stat-number"
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              padding: '0.1rem 0.42rem',
                              borderRadius: 'var(--radius-pill)',
                              backgroundColor:
                                debt.isZeroPercent || debt.interestRateAPR === 0
                                  ? 'var(--color-income-bg)'
                                  : 'var(--color-warning-bg)',
                              color:
                                debt.isZeroPercent || debt.interestRateAPR === 0
                                  ? 'var(--color-income)'
                                  : 'var(--color-warning)',
                            }}
                          >
                            {aprLabel}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            marginTop: '0.12rem',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.38rem',
                            flexWrap: 'wrap',
                          }}
                        >
                          {debt.provider && <span>{debt.provider}</span>}
                          {debt.provider && nextUnpaid && <span>•</span>}
                          {nextUnpaid && (
                            <span style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
                              {bi('งวดถัดไป', 'Next due')} {formatShortMonth(nextUnpaid.month)} (฿
                              {formatNumberTh(nextUnpaid.amount)})
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          {bi('คงเหลือ', 'Remaining')}
                        </div>
                        <div
                          className="stat-number"
                          style={{
                            fontSize: '0.88rem',
                            fontWeight: 700,
                            color: 'var(--color-expense)',
                          }}
                        >
                          ฿{formatNumberTh(debt.remainingBalance)}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Variable Debt Unpaid Month Pills */}
              {effectiveDebt?.paymentMode === 'variable' && unpaidScheduleItems.length > 0 && (
                <div
                  role="group"
                  aria-label={bi('เลือกเดือนที่ต้องการชำระ', 'Select month to pay')}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.35rem',
                    overflowX: 'auto',
                    paddingBottom: '0.1rem',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      color: 'var(--text-muted)',
                      whiteSpace: 'nowrap',
                      flexShrink: 0,
                    }}
                  >
                    {bi('งวดชำระ:', 'Installment:')}
                  </span>
                  {unpaidScheduleItems.map((item) => {
                    const isPicked = effectiveTargetMonth === item.month;
                    return (
                      <button
                        key={item.month}
                        type="button"
                        aria-pressed={isPicked}
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          setTargetMonth(item.month);
                          setExpression(String(round2(item.amount)));
                          setErrorMsg(null);
                        }}
                        className="stat-number"
                        style={{
                          padding: '0.26rem 0.62rem',
                          borderRadius: 'var(--radius-pill)',
                          fontSize: '0.74rem',
                          fontWeight: isPicked ? 700 : 500,
                          whiteSpace: 'nowrap',
                          flexShrink: 0,
                          backgroundColor: isPicked
                            ? 'var(--accent-primary)'
                            : 'var(--bg-surface-2)',
                          color: isPicked ? 'var(--text-on-primary)' : 'var(--text-primary)',
                          border: isPicked
                            ? '1px solid var(--accent-primary)'
                            : '1px solid var(--border-color)',
                        }}
                      >
                        {formatShortMonth(item.month)} · ฿{formatNumberTh(item.amount)}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Compact Live BoT Principal / Interest Split Preview Strip */}
              {debtSplitPreview && effectiveDebt && (
                <div
                  data-testid="debt-split-preview"
                  style={{
                    padding: '0.55rem 0.78rem',
                    borderRadius: '13px',
                    backgroundColor:
                      debtSplitPreview.split.totalPaid > 0 && !debtSplitPreview.split.coversInterest
                        ? 'var(--color-expense-bg)'
                        : 'var(--accent-primary-soft)',
                    border:
                      debtSplitPreview.split.totalPaid > 0 && !debtSplitPreview.split.coversInterest
                        ? '1px solid var(--color-expense-border)'
                        : '1px solid var(--accent-primary-border)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.38rem',
                    fontSize: '0.76rem',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.45rem',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div className="stat-number" style={{ color: 'var(--text-primary)', fontWeight: 500 }}>
                      {bi('ดอกเบี้ย ~', 'Interest ~')}
                      <strong style={{ color: 'var(--color-warning)' }}>
                        ฿{formatNumberTh(debtSplitPreview.split.accruedInterest)}
                      </strong>
                      {' · '}
                      {bi('ตัดต้นจริง', 'Principal')}{' '}
                      <strong style={{ color: 'var(--color-income)' }}>
                        ฿{formatNumberTh(debtSplitPreview.split.principalPaid)}
                      </strong>
                      {' · '}
                      {bi('เหลือ', 'Left')}{' '}
                      <strong style={{ color: 'var(--text-primary)' }}>
                        ฿{formatNumberTh(debtSplitPreview.split.newBalance)}
                      </strong>
                    </div>

                    {!effectiveDebt.isZeroPercent && (
                      <button
                        type="button"
                        onClick={() => {
                          SoundSynthesizer.playClickSound();
                          if (isEditingInterest) {
                            setIsEditingInterest(false);
                          } else {
                            setCustomInterestInput(
                              parsedCustomInterest !== undefined
                                ? String(parsedCustomInterest)
                                : String(debtSplitPreview.autoAccrued)
                            );
                            setIsEditingInterest(true);
                          }
                        }}
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          color: 'var(--accent-primary)',
                          textDecoration: 'underline',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {isEditingInterest ? bi('ซ่อน', 'Hide') : bi('แก้ดอกเบี้ย', 'Edit interest')}
                      </button>
                    )}
                  </div>

                  {isEditingInterest && !effectiveDebt.isZeroPercent && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.45rem',
                        flexWrap: 'wrap',
                      }}
                    >
                      <label
                        htmlFor={customInterestInputId}
                        style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}
                      >
                        {bi('ดอกเบี้ยตามบิลจริง (฿):', 'Actual billed interest (฿):')}
                      </label>
                      <input
                        id={customInterestInputId}
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="0.01"
                        value={customInterestInput}
                        onChange={(e) => setCustomInterestInput(e.target.value)}
                        className="input-field stat-number"
                        style={{
                          width: '108px',
                          padding: '0.24rem 0.5rem',
                          fontSize: '0.78rem',
                          borderRadius: '8px',
                        }}
                      />
                      {customInterestInput.trim() !== '' && (
                        <button
                          type="button"
                          onClick={() => {
                            SoundSynthesizer.playClickSound();
                            setCustomInterestInput('');
                          }}
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.2rem',
                          }}
                        >
                          <RotateCcw size={11} aria-hidden="true" />
                          {bi(`ค่าอัตโนมัติ (${debtSplitPreview.days} วัน)`, `Auto (${debtSplitPreview.days} days)`)}
                        </button>
                      )}
                    </div>
                  )}

                  {debtSplitPreview.split.totalPaid > 0 && !debtSplitPreview.split.coversInterest && (
                    <div
                      role="alert"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        color: 'var(--color-expense)',
                        fontWeight: 600,
                        fontSize: '0.74rem',
                      }}
                    >
                      <AlertTriangle size={13} style={{ flexShrink: 0 }} aria-hidden="true" />
                      <span>
                        {bi(
                          `ยอดจ่ายไม่ครอบคลุมดอกเบี้ยคงค้าง (฿${formatNumberTh(debtSplitPreview.split.accruedInterest)}) เงินต้นจะไม่ลดลง`,
                          `Payment does not cover accrued interest (฿${formatNumberTh(debtSplitPreview.split.accruedInterest)}); principal will not decrease`
                        )}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TACTILE PASTEL CALCULATOR KEYPAD SECTION */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '0.55rem',
          padding: '0.72rem',
          borderRadius: '18px',
          backgroundColor: 'color-mix(in srgb, var(--accent-primary-soft) 45%, var(--bg-surface-2))',
          border: '1.5px solid var(--accent-primary-border)',
        }}
      >
        {/* Expression & Note Display Bar */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.35rem',
            padding: '0.55rem 0.72rem',
            borderRadius: '14px',
            backgroundColor: 'var(--bg-card)',
            border: '1px solid var(--border-color)',
          }}
        >
          {/* Compact Note Input Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <StickyNote
              size={14}
              color="var(--text-muted)"
              style={{ flexShrink: 0 }}
              aria-hidden="true"
            />
            <input
              id={noteInputId}
              type="text"
              aria-label={bi('บันทึกช่วยจำ', 'Note')}
              placeholder={
                mode === 'debt'
                  ? bi('หมายเหตุการชำระ (ไม่บังคับ)...', 'Payment note (optional)...')
                  : bi('บันทึกช่วยจำ... (เช่น กาแฟ, ค่ารถไฟฟ้า)', 'Add a note... (e.g., Coffee, Transit)')
              }
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={255}
              style={{
                width: '100%',
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '0.82rem',
                color: 'var(--text-primary)',
                padding: '0.1rem 0',
              }}
            />
            {expression.length > 0 && (
              <button
                type="button"
                onClick={handleClearExpression}
                aria-label={bi('ล้างตัวเลขทั้งหมด', 'Clear all digits')}
                title={bi('ล้างทั้งหมด (C)', 'Clear all (C)')}
                style={{
                  padding: '0.16rem 0.48rem',
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--bg-surface-2)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-muted)',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                C
              </button>
            )}
          </div>

          {/* Expression & Tabular Result Readout */}
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: '0.5rem',
              borderTop: '1px dashed var(--border-subtle)',
              paddingTop: '0.35rem',
              minHeight: '2.1rem',
            }}
          >
            <span
              data-testid="calculator-expression-readout"
              className="stat-number"
              style={{
                fontSize: '0.78rem',
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                flex: 1,
              }}
              title={formattedExpression}
            >
              {evalResult.isExpression
                ? formattedExpression
                : rapidSavedCount > 0
                  ? bi(`บันทึกแล้ว ${rapidSavedCount} รายการ`, `Saved ${rapidSavedCount} items`)
                  : ''}
            </span>

            <div
              data-testid="calculator-display-value"
              className="stat-number"
              style={{
                fontSize: evalResult.error ? '0.92rem' : '1.5rem',
                fontWeight: 700,
                color: evalResult.error ? 'var(--color-expense)' : accentColor,
                lineHeight: 1.15,
                textAlign: 'right',
                whiteSpace: 'nowrap',
              }}
            >
              {evalResult.error
                ? evalResult.error
                : evalResult.value !== null
                  ? `฿${formatNumberTh(evalResult.value)}`
                  : '฿0'}
            </div>
          </div>
        </div>

        {/* Utility Row: DateInput + Add Another (+ เพิ่มต่อ) + Evaluate (=) / Save (✓ บันทึก) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.42rem',
            flexWrap: 'wrap',
          }}
        >
          <DateInput
            value={date}
            onChange={setDate}
            ariaLabel={bi('วันที่ทำรายการ', 'Transaction date')}
            compact
            required
            style={{ width: '142px', flexShrink: 0 }}
          />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              flex: 1,
              justifyContent: 'flex-end',
              minWidth: '170px',
            }}
          >
            {!isEditMode && (
              <button
                type="button"
                disabled={!canSave}
                onClick={() => void handleSave(true)}
                data-testid="quick-add-continue-btn"
                style={{
                  minHeight: '38px',
                  padding: '0.38rem 0.72rem',
                  borderRadius: '11px',
                  backgroundColor: 'var(--bg-card)',
                  border: '1.5px solid var(--accent-primary-border)',
                  color: 'var(--accent-primary)',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.25rem',
                  whiteSpace: 'nowrap',
                  opacity: canSave ? 1 : 0.45,
                  cursor: canSave ? 'pointer' : 'not-allowed',
                }}
              >
                <Plus size={14} aria-hidden="true" />
                <span>{bi('เพิ่มต่อ', 'Add Another')}</span>
              </button>
            )}

            {showEvaluateBtn ? (
              <button
                type="button"
                onClick={handleEvaluate}
                aria-label={bi('คำนวณผลลัพธ์', 'Evaluate expression')}
                data-testid="calculator-equals-btn"
                style={{
                  minHeight: '38px',
                  minWidth: '94px',
                  flex: 1,
                  maxWidth: '150px',
                  padding: '0.4rem 0.85rem',
                  borderRadius: '11px',
                  background: 'var(--color-primary-gradient)',
                  color: 'var(--text-on-primary)',
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                =
              </button>
            ) : (
              <button
                type="button"
                disabled={!canSave}
                onClick={() => void handleSave(false)}
                data-testid="quick-add-submit-btn"
                style={{
                  minHeight: '38px',
                  flex: 1,
                  maxWidth: '175px',
                  padding: '0.4rem 0.9rem',
                  borderRadius: '11px',
                  background:
                    mode === 'income'
                      ? 'var(--color-income-gradient)'
                      : mode === 'expense'
                        ? 'var(--color-expense-gradient)'
                        : 'var(--color-primary-gradient)',
                  color: 'var(--text-on-primary)',
                  fontSize: '0.86rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.32rem',
                  whiteSpace: 'nowrap',
                  boxShadow: canSave ? 'var(--shadow-xs)' : 'none',
                  opacity: canSave ? 1 : 0.45,
                  cursor: canSave ? 'pointer' : 'not-allowed',
                }}
              >
                <Check size={16} aria-hidden="true" />
                <span>{isEditMode ? bi('บันทึกแก้ไข', 'Update') : bi('บันทึก', 'Save')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Validation Error */}
        {errorMsg && (
          <p role="alert" className="form-error" style={{ margin: 0, fontSize: '0.78rem' }}>
            {errorMsg}
          </p>
        )}

        {/* 4×4 Tactile Keypad Grid */}
        <div
          role="group"
          aria-label={bi('แป้นเครื่องคิดเลข', 'Calculator keypad')}
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            gap: '0.42rem',
          }}
        >
          {keypadRows.flat().map((key) => {
            const isOp = key.kind === 'op';
            const isBackspace = key.kind === 'backspace';

            return (
              <button
                key={key.label}
                type="button"
                aria-label={key.ariaLabel}
                data-testid={`calc-key-${key.label}`}
                onClick={() => {
                  if (isBackspace && longPressTriggeredRef.current) {
                    longPressTriggeredRef.current = false;
                    return;
                  }
                  key.onPress();
                }}
                onPointerDown={isBackspace ? startBackspacePress : undefined}
                onPointerUp={isBackspace ? endBackspacePress : undefined}
                onPointerLeave={isBackspace ? endBackspacePress : undefined}
                onPointerCancel={isBackspace ? endBackspacePress : undefined}
                className="stat-number"
                style={{
                  minHeight: '46px',
                  borderRadius: '13px',
                  fontSize: isOp ? '1.18rem' : '1.08rem',
                  fontWeight: isOp ? 700 : 600,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  touchAction: 'manipulation',
                  userSelect: 'none',
                  backgroundColor: isOp
                    ? 'var(--accent-primary-soft)'
                    : isBackspace
                      ? 'var(--bg-surface-2)'
                      : 'var(--bg-card)',
                  border: isOp
                    ? '1.5px solid var(--accent-primary-border)'
                    : '1px solid var(--border-color)',
                  color: isOp
                    ? 'var(--accent-primary)'
                    : isBackspace
                      ? 'var(--text-secondary)'
                      : 'var(--text-primary)',
                  boxShadow: isOp ? 'none' : 'var(--shadow-xs)',
                  transition: 'transform 0.08s ease, background-color 0.12s ease',
                }}
              >
                {isBackspace ? <Delete size={19} aria-hidden="true" /> : key.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export const CalculatorEntryModal: React.FC = () => {
  const { isQuickAddOpen, quickAddPreset, closeQuickAdd } = useFinance();
  const { bi } = useTranslation();

  const isEditMode = Boolean(quickAddPreset?.editTransaction);

  const formKey = [
    quickAddPreset?.editTransaction?.id ?? 'new',
    quickAddPreset?.mode ?? '',
    quickAddPreset?.type ?? '',
    quickAddPreset?.debtId ?? '',
    quickAddPreset?.linkedTaskId ?? '',
    quickAddPreset?.bookId ?? '',
    quickAddPreset?.amount ?? '',
    quickAddPreset?.categoryId ?? '',
    quickAddPreset?.date ?? '',
    quickAddPreset?.description ?? '',
  ].join('|');

  return (
    <Modal
      isOpen={isQuickAddOpen}
      onClose={closeQuickAdd}
      maxWidth="540px"
      data-testid="quick-transaction-modal"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {isEditMode ? (
            <Edit3 size={18} color="var(--accent-primary)" aria-hidden="true" />
          ) : (
            <Calculator size={18} color="var(--accent-primary)" aria-hidden="true" />
          )}
          <span>{isEditMode ? bi('แก้ไขรายการ', 'Edit Transaction') : bi('บันทึกรายการ', 'New Transaction')}</span>
        </div>
      }
    >
      {isQuickAddOpen && (
        <CalculatorEntryBody
          key={formKey}
          preset={quickAddPreset}
          onClose={closeQuickAdd}
        />
      )}
    </Modal>
  );
};

export default CalculatorEntryModal;
