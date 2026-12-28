import { AccountBook, DEFAULT_BOOK_ID } from '../../types/book';
import { Transaction } from '../../types/transaction';
import { round2, stepMonth } from '../../utils/dateUtils';

export interface BookWalletSnapshot {
  /** Sum of openingBalance for the scoped book(s) */
  openingBalance: number;
  /** Real balance carried over from all months strictly before selectedMonth (includes openingBalance) */
  carryoverFromPrior: number;
  /** Real income in selectedMonth (excluding internal book transfers) */
  monthRealIncome: number;
  /** Real expense in selectedMonth (excluding internal book transfers) */
  monthRealExpense: number;
  /** Real monthly net cashflow (monthRealIncome - monthRealExpense) */
  monthRealNet: number;
  /** Net effect of internal book transfers for the active book in selectedMonth (always 0 for 'all') */
  monthTransferNet: number;
  /** True cumulative cash balance at end of selectedMonth = carryoverFromPrior + monthRealNet + monthTransferNet */
  realCumulativeBalance: number;
  /** Net surplus from the immediately preceding month (stepMonth(selectedMonth, -1)) */
  previousMonthSurplus: number;
  /** Whether any prior-month transactions or non-zero opening balance contribute to carryover */
  hasCarryoverActivity: boolean;
}

export function isInternalBookTransfer(tx: Pick<Transaction, 'transferKind'>): boolean {
  return tx.transferKind === 'book_transfer';
}

export function filterRealFlowTransactions(transactions: Transaction[]): Transaction[] {
  return transactions.filter((tx) => !isInternalBookTransfer(tx));
}

function belongsToScope(tx: Transaction, activeBookId: string): boolean {
  if (activeBookId === 'all') return true;
  return (tx.bookId ?? DEFAULT_BOOK_ID) === activeBookId;
}

/**
 * Computes the true real-money wallet balance for an account book (or 'all' books combined)
 * as of `selectedMonth`, incorporating:
 * 1. Opening Balance on each book
 * 2. Automatic carryover from all prior months (`tx.date.slice(0, 7) < selectedMonth`)
 * 3. Internal book transfers (affecting individual books, cancelling out to 0 across 'all')
 * 4. Previous month surplus (for 1-click "Save last month's leftover" prompt)
 */
export function calculateBookWalletSnapshot(
  allTransactions: Transaction[],
  books: AccountBook[],
  activeBookId: string,
  selectedMonth: string
): BookWalletSnapshot {
  const scopedBooks =
    activeBookId === 'all'
      ? books
      : books.filter((b) => b.id === activeBookId);

  const openingBalance = round2(
    scopedBooks.reduce((sum, b) => sum + (b.openingBalance ?? 0), 0)
  );

  const prevMonth = stepMonth(selectedMonth, -1);

  let priorDelta = 0;
  let hasPriorTx = false;
  let monthRealIncome = 0;
  let monthRealExpense = 0;
  let monthTransferNet = 0;
  let prevMonthNet = 0;

  for (let i = 0; i < allTransactions.length; i++) {
    const tx = allTransactions[i];
    if (!belongsToScope(tx, activeBookId)) continue;
    if (!tx.date || tx.date.length < 7) continue;

    const txMonth = tx.date.slice(0, 7);
    const isTransfer = isInternalBookTransfer(tx);
    const signedAmount = tx.type === 'income' ? tx.amount : -tx.amount;

    if (txMonth < selectedMonth) {
      priorDelta += signedAmount;
      hasPriorTx = true;
      if (txMonth === prevMonth && !isTransfer) {
        prevMonthNet += signedAmount;
      }
    } else if (txMonth === selectedMonth) {
      if (isTransfer) {
        if (activeBookId !== 'all') {
          monthTransferNet += signedAmount;
        }
      } else if (tx.type === 'income') {
        monthRealIncome += tx.amount;
      } else {
        monthRealExpense += tx.amount;
      }
    }
  }

  const roundedPriorDelta = round2(priorDelta);
  const carryoverFromPrior = round2(openingBalance + roundedPriorDelta);
  const roundedMonthIncome = round2(monthRealIncome);
  const roundedMonthExpense = round2(monthRealExpense);
  const monthRealNet = round2(roundedMonthIncome - roundedMonthExpense);
  const roundedTransferNet = round2(monthTransferNet);
  const realCumulativeBalance = round2(carryoverFromPrior + monthRealNet + roundedTransferNet);
  const previousMonthSurplus = round2(prevMonthNet);

  return {
    openingBalance,
    carryoverFromPrior,
    monthRealIncome: roundedMonthIncome,
    monthRealExpense: roundedMonthExpense,
    monthRealNet,
    monthTransferNet: roundedTransferNet,
    realCumulativeBalance,
    previousMonthSurplus,
    hasCarryoverActivity: openingBalance !== 0 || hasPriorTx,
  };
}

/**
 * Computes the all-time current cash balance of a single AccountBook
 * (openingBalance + all income/transfers-in - all expense/transfers-out).
 */
export function calculateBookCurrentBalance(
  allTransactions: Transaction[],
  book: Pick<AccountBook, 'id' | 'openingBalance'>
): number {
  let delta = book.openingBalance ?? 0;
  for (let i = 0; i < allTransactions.length; i++) {
    const tx = allTransactions[i];
    if ((tx.bookId ?? DEFAULT_BOOK_ID) !== book.id) continue;
    delta += tx.type === 'income' ? tx.amount : -tx.amount;
  }
  return round2(delta);
}
