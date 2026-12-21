export type Language = 'ckb' | 'ar' | 'en';
export type Currency = 'IQD' | 'USD';
export type TransactionType = 'expense' | 'income' | 'transfer';
export type PeriodType = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
export type TabType = 'home' | 'transactions' | 'analytics' | 'budgets' | 'debts' | 'settings';

export interface Category {
  id: string;
  name: Record<Language, string>;
  type: 'expense' | 'income';
  icon: string;
  color: string;
  isCustom?: boolean;
}

export interface Wallet {
  id: string;
  name: Record<Language, string>;
  type: 'cash' | 'bank' | 'card' | 'savings';
  initialBalance: number;
  color: string;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  date: string;
  note: string;
}

export interface Budget {
  categoryId: string;
  monthlyLimit: number;
}

export interface DebtItem {
  id: string;
  type: 'owed_to_me' | 'i_owe'; // owed_to_me = قەرزی لام (خەڵک بۆم قەرزدارە), i_owe = قەرزی سەرم (من قەرزدارم)
  personName: string;
  phone?: string;
  amount: number; // In IQD base
  paidAmount: number; // In IQD base
  date: string; // YYYY-MM-DD
  dueDate?: string; // YYYY-MM-DD
  note: string;
  isSettled: boolean;
}

export interface RecurringRule {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  walletId: string;
  dayOfMonth: number;
  lastAppliedMonth?: string;
}

export interface AppSettings {
  language: Language;
  currency: Currency;
  exchangeRate: number;
  darkMode: boolean;
  pinEnabled: boolean;
  pinCode: string;
  autoDriveSync: boolean;
}

export interface AppData {
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  budgets: Budget[];
  debts: DebtItem[];
  recurring: RecurringRule[];
  settings: AppSettings;
  updatedAt: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  provider: 'password' | 'google' | 'local';
}
