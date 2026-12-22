import { Currency, Language, PeriodType, Transaction, Wallet } from './types';
import { t } from './i18n';

export function formatMoney(
  amountInIqd: number,
  currency: Currency,
  exchangeRate: number,
  lang: Language
): string {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1500;
  if (currency === 'USD') {
    const usd = amountInIqd / safeRate;
    const formatted = new Intl.NumberFormat('en-US', {
      minimumFractionDigits: usd % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    }).format(Math.abs(usd));
    const sign = amountInIqd < 0 ? '-' : '';
    return `${sign}$${formatted}`;
  }
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(Math.round(Math.abs(amountInIqd)));
  const sign = amountInIqd < 0 ? '-' : '';
  const suffix = lang === 'en' ? ' IQD' : ' د.ع';
  return `${sign}${formatted}${suffix}`;
}

export function inputToIqd(inputAmount: number, currency: Currency, exchangeRate: number): number {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1500;
  return currency === 'USD' ? Math.round(inputAmount * safeRate) : Math.round(inputAmount);
}

export function iqdToDisplayNumber(amountInIqd: number, currency: Currency, exchangeRate: number): number {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1500;
  if (currency === 'USD') {
    return Number((amountInIqd / safeRate).toFixed(2));
  }
  return Math.round(amountInIqd);
}

export function getDateKey(isoDate: string): string {
  return isoDate.slice(0, 10);
}

export function formatFriendlyDate(dateKey: string, lang: Language): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayKey = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  const yestKey = `${yest.getFullYear()}-${pad(yest.getMonth() + 1)}-${pad(yest.getDate())}`;

  if (dateKey === todayKey) return t(lang, 'today');
  if (dateKey === yestKey) return t(lang, 'yesterday');

  const [y, m, d] = dateKey.split('-').map(Number);
  const dateObj = new Date(y, (m || 1) - 1, d || 1);
  const locale = lang === 'en' ? 'en-US' : lang === 'ar' ? 'ar-IQ' : 'ckb-IQ';
  try {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(dateObj);
  } catch {
    return dateKey;
  }
}

export function filterTransactionsByPeriod(
  transactions: Transaction[],
  period: PeriodType,
  customStart: string,
  customEnd: string
): Transaction[] {
  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return transactions.filter((tx) => {
    const txDate = new Date(tx.date);
    if (Number.isNaN(txDate.getTime())) return true;

    if (period === 'daily') {
      return txDate >= startOfDay;
    }
    if (period === 'weekly') {
      const weekAgo = new Date(startOfDay);
      weekAgo.setDate(weekAgo.getDate() - 6);
      return txDate >= weekAgo;
    }
    if (period === 'monthly') {
      return (
        txDate.getFullYear() === now.getFullYear() &&
        txDate.getMonth() === now.getMonth()
      );
    }
    if (period === 'yearly') {
      return txDate.getFullYear() === now.getFullYear();
    }
    if (period === 'custom') {
      const key = getDateKey(tx.date);
      const afterStart = !customStart || key >= customStart;
      const beforeEnd = !customEnd || key <= customEnd;
      return afterStart && beforeEnd;
    }
    return true;
  });
}

export function calculateWalletBalances(
  wallets: Wallet[],
  transactions: Transaction[]
): Record<string, number> {
  const map: Record<string, number> = {};
  for (const w of wallets) {
    map[w.id] = w.initialBalance;
  }
  for (const tx of transactions) {
    if (tx.type === 'income') {
      map[tx.walletId] = (map[tx.walletId] ?? 0) + tx.amount;
    } else if (tx.type === 'expense') {
      map[tx.walletId] = (map[tx.walletId] ?? 0) - tx.amount;
    } else if (tx.type === 'transfer') {
      map[tx.walletId] = (map[tx.walletId] ?? 0) - tx.amount;
      if (tx.toWalletId) {
        map[tx.toWalletId] = (map[tx.toWalletId] ?? 0) + tx.amount;
      }
    }
  }
  return map;
}

export function nowLocalDateTimeInput(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function exportTransactionsToCsv(
  transactions: Transaction[],
  categoryLookup: Record<string, string>,
  walletLookup: Record<string, string>,
  currency: Currency,
  exchangeRate: number
): void {
  const headers = ['Date', 'Type', 'Category', 'Wallet', 'Amount', 'Currency', 'Note'];
  const rows = transactions.map((tx) => {
    const val = iqdToDisplayNumber(tx.amount, currency, exchangeRate);
    return [
      tx.date.replace('T', ' '),
      tx.type,
      categoryLookup[tx.categoryId] || tx.categoryId,
      walletLookup[tx.walletId] || tx.walletId,
      String(val),
      currency,
      `"${(tx.note || '').replace(/"/g, '""')}"`,
    ].join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `my-expense-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}


export async function hashPin(pin: string): Promise<string> {
  const input = `my-expense-pin-v5:${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback deterministic hash for non-HTTPS local preview
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb-${(h >>> 0).toString(16)}`;
}

export function resolveCloudSyncData<T extends { updatedAt?: string; transactions?: unknown[]; debts?: unknown[] }>(
  localData: T,
  cloudData: T | null
): { winner: 'cloud' | 'local'; data: T } {
  if (!cloudData) return { winner: 'local', data: localData };
  const localHasRecords =
    (localData.transactions?.length || 0) > 0 || (localData.debts?.length || 0) > 0;
  const cloudHasRecords =
    (cloudData.transactions?.length || 0) > 0 || (cloudData.debts?.length || 0) > 0;

  if (cloudHasRecords && !localHasRecords) {
    return { winner: 'cloud', data: cloudData };
  }
  if (localHasRecords && !cloudHasRecords) {
    return { winner: 'local', data: localData };
  }

  const localTime = Date.parse(localData.updatedAt || '') || 0;
  const cloudTime = Date.parse(cloudData.updatedAt || '') || 0;
  if (cloudTime >= localTime) {
    return { winner: 'cloud', data: cloudData };
  }
  return { winner: 'local', data: localData };
}
