import { AppData, Category, Wallet } from './types';

export const DEFAULT_CATEGORIES: Category[] = [
  { id: 'food', name: { ckb: 'خواردن و چێشتخانە', ar: 'طعام ومطاعم', en: 'Food & Dining' }, type: 'expense', icon: 'Utensils', color: '#f97316' },
  { id: 'groceries', name: { ckb: 'بازاڕ و ماڵەوە', ar: 'مشتريات المنزل', en: 'Groceries' }, type: 'expense', icon: 'ShoppingCart', color: '#10b981' },
  { id: 'transport', name: { ckb: 'هاتووچۆ و بەنزین', ar: 'مواصلات ووقود', en: 'Transport' }, type: 'expense', icon: 'Car', color: '#3b82f6' },
  { id: 'bills', name: { ckb: 'پسوڵە و ئینتەرنێت', ar: 'فواتير وإنترنت', en: 'Bills & Utilities' }, type: 'expense', icon: 'Zap', color: '#eab308' },
  { id: 'home', name: { ckb: 'کرێ و خانووبەرە', ar: 'سكن وإيجار', en: 'Housing' }, type: 'expense', icon: 'Home', color: '#8b5cf6' },
  { id: 'health', name: { ckb: 'تەندروستی و دەرمان', ar: 'صحة ودواء', en: 'Health' }, type: 'expense', icon: 'HeartPulse', color: '#ef4444' },
  { id: 'shopping', name: { ckb: 'جلوبەرگ و کڕین', ar: 'تسوق وملابس', en: 'Shopping' }, type: 'expense', icon: 'ShoppingBag', color: '#ec4899' },
  { id: 'education', name: { ckb: 'خوێندن و کتێب', ar: 'تعليم وكتب', en: 'Education' }, type: 'expense', icon: 'GraduationCap', color: '#06b6d4' },
  { id: 'other_exp', name: { ckb: 'خەرجی تر', ar: 'مصاريف أخرى', en: 'Other Expense' }, type: 'expense', icon: 'MoreHorizontal', color: '#64748b' },

  { id: 'salary', name: { ckb: 'مووچە', ar: 'الراتب', en: 'Salary' }, type: 'income', icon: 'Briefcase', color: '#059669' },
  { id: 'freelance', name: { ckb: 'کاری سەربەخۆ', ar: 'عمل حر', en: 'Freelance' }, type: 'income', icon: 'Laptop', color: '#0d9488' },
  { id: 'business', name: { ckb: 'بازرگانی و فرۆشتن', ar: 'تجارة ومبيعات', en: 'Business' }, type: 'income', icon: 'TrendingUp', color: '#2563eb' },
  { id: 'gift', name: { ckb: 'دیاری و پاداشت', ar: 'هدية ومكافأة', en: 'Gift & Bonus' }, type: 'income', icon: 'Gift', color: '#d946ef' },
  { id: 'other_inc', name: { ckb: 'داهاتی تر', ar: 'دخل آخر', en: 'Other Income' }, type: 'income', icon: 'Coins', color: '#16a34a' },
];

export const DEFAULT_WALLETS: Wallet[] = [
  { id: 'cash', name: { ckb: 'نەختینە (کاش)', ar: 'نقدي (كاش)', en: 'Cash' }, type: 'cash', initialBalance: 250000, color: '#0f766e' },
  { id: 'bank', name: { ckb: 'هەژماری بانکی', ar: 'حساب بنكي', en: 'Bank Account' }, type: 'bank', initialBalance: 1000000, color: '#2563eb' },
  { id: 'card', name: { ckb: 'کارتی بانکی', ar: 'بطاقة بنكية', en: 'Debit / Card' }, type: 'card', initialBalance: 150000, color: '#7c3aed' },
  { id: 'savings', name: { ckb: 'پاشەکەوت', ar: 'الادخار', en: 'Savings' }, type: 'savings', initialBalance: 500000, color: '#d97706' },
];

function daysAgoIso(daysAgo: number, hour = 12): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 30, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const INITIAL_APP_DATA: AppData = {
  transactions: [
    {
      id: 'tx-demo-1',
      type: 'income',
      amount: 950000,
      categoryId: 'salary',
      walletId: 'bank',
      date: daysAgoIso(4, 10),
      note: 'مووچەی ئەم مانگە',
    },
    {
      id: 'tx-demo-2',
      type: 'expense',
      amount: 45000,
      categoryId: 'groceries',
      walletId: 'cash',
      date: daysAgoIso(0, 14),
      note: 'کڕینی پێداویستی ماڵەوە',
    },
    {
      id: 'tx-demo-3',
      type: 'expense',
      amount: 18000,
      categoryId: 'food',
      walletId: 'cash',
      date: daysAgoIso(0, 19),
      note: 'نانی ئێوارە لەگەڵ هاوڕێیان',
    },
    {
      id: 'tx-demo-4',
      type: 'expense',
      amount: 35000,
      categoryId: 'transport',
      walletId: 'cash',
      date: daysAgoIso(1, 9),
      note: 'بەنزین و خزمەتگوزاری سەیارە',
    },
    {
      id: 'tx-demo-5',
      type: 'expense',
      amount: 40000,
      categoryId: 'bills',
      walletId: 'card',
      date: daysAgoIso(2, 16),
      note: 'بەشداربوونی ئینتەرنێتی مانگانە',
    },
  ],
  categories: DEFAULT_CATEGORIES,
  wallets: DEFAULT_WALLETS,
  budgets: [
    { categoryId: 'food', monthlyLimit: 200000 },
    { categoryId: 'groceries', monthlyLimit: 350000 },
    { categoryId: 'transport', monthlyLimit: 150000 },
  ],
  debts: [
    {
      id: 'debt-demo-1',
      type: 'owed_to_me',
      personName: 'ئارام عەلی',
      phone: '07501234567',
      amount: 150000,
      paidAmount: 50000,
      date: daysAgoIso(5, 11).slice(0, 10),
      dueDate: daysAgoIso(-10, 11).slice(0, 10),
      note: 'قەرزی کاتی',
      isSettled: false,
    },
  ],
  recurring: [
    {
      id: 'rec-demo-1',
      title: 'ئینتەرنێتی مانگانە',
      type: 'expense',
      amount: 40000,
      categoryId: 'bills',
      walletId: 'cash',
      dayOfMonth: 1,
    },
  ],
  settings: {
    language: 'ckb',
    currency: 'IQD',
    exchangeRate: 1500,
    darkMode: false,
    pinEnabled: false,
    pinCode: '',
    autoDriveSync: false,
  },
  updatedAt: new Date().toISOString(),
};
