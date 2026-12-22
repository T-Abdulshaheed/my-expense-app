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
  { id: 'cash', name: { ckb: 'نەختینە (کاش)', ar: 'نقدي (كاش)', en: 'Cash' }, type: 'cash', initialBalance: 0, color: '#0f766e' },
  { id: 'bank', name: { ckb: 'هەژماری بانکی', ar: 'حساب بنكي', en: 'Bank Account' }, type: 'bank', initialBalance: 0, color: '#2563eb' },
  { id: 'savings', name: { ckb: 'پاشەکەوت', ar: 'الادخار', en: 'Savings' }, type: 'savings', initialBalance: 0, color: '#d97706' },
];

export const EMPTY_APP_DATA: AppData = {
  transactions: [],
  categories: DEFAULT_CATEGORIES,
  wallets: DEFAULT_WALLETS,
  budgets: [],
  debts: [],
  recurring: [],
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
