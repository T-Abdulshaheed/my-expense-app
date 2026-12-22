import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  Home,
  ListOrdered,
  PieChart,
  Wallet as WalletIcon,
  Settings,
  Plus,
  Search,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowLeftRight,
  Calendar as CalendarIcon,
  List,
  Sun,
  Moon,
  Download,
  Upload,
  Cloud,
  RefreshCw,
  LogOut,
  LogIn,
  Smartphone,
  Shield,
  Repeat,
  Trash2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  HardDrive,
  HandCoins,
  Printer,
  Phone,
  Check,
  Wifi,
  MoreVertical,
  Sparkles,
} from 'lucide-react';
import {
  AppData,
  Budget,
  Category,
  DebtItem,
  PeriodType,
  RecurringRule,
  TabType,
  Transaction,
  TransactionType,
  UserProfile,
  Wallet,
} from './types';
import { EMPTY_APP_DATA } from './defaults';
import { LandingPage } from './components/LandingPage';
import { BrandLogo } from './components/BrandLogo';
import { t } from './i18n';
import {
  calculateWalletBalances,
  exportTransactionsToCsv,
  filterTransactionsByPeriod,
  formatFriendlyDate,
  formatMoney,
  generateId,
  getDateKey,
  hashPin,
  inputToIqd,
  nowLocalDateTimeInput,
  resolveCloudSyncData,
} from './utils';
import {
  isFirebaseConfigured,
  loadUserDataFromCloud,
  logoutFirebase,
  saveUserDataToCloud,
  signInWithGoogleAndDrive,
  subscribeToAuth,
} from './services/firebase';
import {
  restoreDataFromGoogleDrive,
  syncDataToGoogleDrive,
} from './services/googleDrive';
import { CategoryIcon } from './components/CategoryIcon';
import { PinLockScreen } from './components/PinLockScreen';
import { DonutChart } from './components/DonutChart';
import { BarChart } from './components/BarChart';
const TransactionModal = lazy(() => import('./components/TransactionModal').then((m) => ({ default: m.TransactionModal })));
const AuthModal = lazy(() => import('./components/AuthModal').then((m) => ({ default: m.AuthModal })));
const PrintableReportModal = lazy(() => import('./components/PrintableReportModal').then((m) => ({ default: m.PrintableReportModal })));
const DebtPaymentModal = lazy(() => import('./components/DebtPaymentModal').then((m) => ({ default: m.DebtPaymentModal })));

const STORAGE_KEY = 'my_expense_app_data_v1';
const USER_STORAGE_KEY = 'my_expense_local_user_v1';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function getGreeting(lang: 'ckb' | 'ar' | 'en'): string {
  const h = new Date().getHours();
  if (lang === 'en') return h < 12 ? 'Good morning!' : h < 18 ? 'Good afternoon!' : 'Good evening!';
  if (lang === 'ar') return h < 12 ? 'صباح الخير!' : h < 18 ? 'مساء الخير!' : 'مساء النور!';
  return h < 12 ? 'بەیانیت باش!' : h < 18 ? 'ڕۆژت باش!' : 'ئێوارەت باش!';
}

function useAnimatedNumber(target: number, duration = 380): number {
  const [display, setDisplay] = useState(target);
  const prevRef = useRef(target);

  useEffect(() => {
    const startVal = prevRef.current;
    if (startVal === target) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      prevRef.current = target;
      setDisplay(target);
      return;
    }
    let frameId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        prevRef.current = target;
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return display;
}

export default function App() {
  const [data, setData] = useState<AppData>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppData>;
        return {
          ...EMPTY_APP_DATA,
          ...parsed,
          debts: Array.isArray(parsed.debts) ? parsed.debts : EMPTY_APP_DATA.debts,
          settings: { ...EMPTY_APP_DATA.settings, ...(parsed.settings || {}) },
        };
      }
    } catch {
      // Fallback
    }
    return EMPTY_APP_DATA;
  });

  const [activeTab, setActiveTab] = useState<TabType>('home');
  const [period, setPeriod] = useState<PeriodType>('monthly');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalInitialType, setModalInitialType] = useState<TransactionType>('expense');
  const [reportModalOpen, setReportModalOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [txViewMode, setTxViewMode] = useState<'list' | 'calendar'>('list');
  const [calMonth, setCalMonth] = useState(() => {
    const n = new Date();
    return new Date(n.getFullYear(), n.getMonth(), 1);
  });
  const [selectedCalDate, setSelectedCalDate] = useState<string>(() =>
    new Date().toISOString().slice(0, 10)
  );

  const [analyticsType, setAnalyticsType] = useState<'expense' | 'income'>('expense');

  const [newWalletName, setNewWalletName] = useState('');
  const [newWalletBalance, setNewWalletBalance] = useState('');
  const [showWalletForm, setShowWalletForm] = useState(false);
  const [budgetCatId, setBudgetCatId] = useState('food');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [showBudgetForm, setShowBudgetForm] = useState(false);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('cash');

  // Debts state
  const [debtFilter, setDebtFilter] = useState<'all' | 'owed_to_me' | 'i_owe'>('all');
  const [showDebtForm, setShowDebtForm] = useState(false);
  const [debtType, setDebtType] = useState<'owed_to_me' | 'i_owe'>('owed_to_me');
  const [debtPerson, setDebtPerson] = useState('');
  const [debtPhone, setDebtPhone] = useState('');
  const [debtAmount, setDebtAmount] = useState('');
  const [debtPaid, setDebtPaid] = useState('');
  const [debtDue, setDebtDue] = useState('');
  const [debtNote, setDebtNote] = useState('');
  const [payingDebt, setPayingDebt] = useState<DebtItem | null>(null);

  // Recurring form
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recCatId, setRecCatId] = useState('bills');
  const [recDay, setRecDay] = useState('1');

  const [user, setUser] = useState<UserProfile | null>(() => {
    try {
      const raw = localStorage.getItem(USER_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as UserProfile) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  const [isUnlocked, setIsUnlocked] = useState(() => !data.settings.pinEnabled);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { language: lang, currency, exchangeRate, darkMode } = data.settings;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    document.documentElement.dir = lang === 'en' ? 'ltr' : 'rtl';
    document.documentElement.lang = lang;
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [lang, darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota errors
    }

    if (user && isFirebaseConfigured && user.provider !== 'local' && cloudLoaded) {
      const timer = setTimeout(() => {
        saveUserDataToCloud(user.uid, data)
          .then(() => setLastSyncedAt(new Date().toLocaleTimeString()))
          .catch(() => {});
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [data, user, cloudLoaded]);

  useEffect(() => {
    if (!data.settings.autoDriveSync || !driveToken) return;
    const timer = setTimeout(() => {
      syncDataToGoogleDrive(driveToken, data)
        .then(() => setLastSyncedAt(new Date().toLocaleTimeString()))
        .catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [data, driveToken]);

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    return subscribeToAuth(async (fbUser) => {
      if (fbUser) {
        const profile: UserProfile = {
          uid: fbUser.uid,
          email: fbUser.email || '',
          displayName: fbUser.displayName || fbUser.email?.split('@')[0] || 'User',
          photoURL: fbUser.photoURL || undefined,
          provider: fbUser.providerData[0]?.providerId === 'google.com' ? 'google' : 'password',
        };
        setUser(profile);
        try {
          const cloudData = await loadUserDataFromCloud(fbUser.uid);
          if (cloudData) {
            setData((prev) => {
              const resolved = resolveCloudSyncData(prev, cloudData);
              if (resolved.winner === 'cloud') {
                return {
                  ...EMPTY_APP_DATA,
                  ...resolved.data,
                  debts: Array.isArray(resolved.data.debts) ? resolved.data.debts : [],
                  settings: { ...prev.settings, ...(resolved.data.settings || {}) },
                };
              }
              return prev;
            });
          }
          setCloudLoaded(true);
        } catch {
          // Keep local data if offline; avoid overwriting cloud until loaded
        }
      }
    });
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    } else {
      setShowInstallGuide(true);
    }
  };

  const categoryMap = useMemo(() => {
    const map: Record<string, Category> = {};
    for (const c of data.categories) map[c.id] = c;
    return map;
  }, [data.categories]);

  const walletMap = useMemo(() => {
    const map: Record<string, Wallet> = {};
    for (const w of data.wallets) map[w.id] = w;
    return map;
  }, [data.wallets]);

  const walletBalances = useMemo(
    () => calculateWalletBalances(data.wallets, data.transactions),
    [data.wallets, data.transactions]
  );

  const totalNetBalance = useMemo(
    () => Object.values(walletBalances).reduce((acc, v) => acc + v, 0),
    [walletBalances]
  );

  const animatedTotalBalance = useAnimatedNumber(totalNetBalance);

  const periodTransactions = useMemo(
    () => filterTransactionsByPeriod(data.transactions, period, customStart, customEnd),
    [data.transactions, period, customStart, customEnd]
  );

  const periodIncome = useMemo(
    () => periodTransactions.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0),
    [periodTransactions]
  );

  const periodExpense = useMemo(
    () => periodTransactions.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0),
    [periodTransactions]
  );

  const topExpenseCategories = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const tx of periodTransactions) {
      if (tx.type === 'expense') {
        totals[tx.categoryId] = (totals[tx.categoryId] || 0) + tx.amount;
      }
    }
    return Object.entries(totals)
      .map(([id, value]) => ({
        id,
        category: categoryMap[id],
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3);
  }, [periodTransactions, categoryMap]);

  const sortedPeriodTx = useMemo(
    () => [...periodTransactions].sort((a, b) => b.date.localeCompare(a.date)),
    [periodTransactions]
  );

  const groupedRecent = useMemo(() => {
    const groups: Record<string, Transaction[]> = {};
    for (const tx of sortedPeriodTx.slice(0, 12)) {
      const key = getDateKey(tx.date);
      if (!groups[key]) groups[key] = [];
      groups[key].push(tx);
    }
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [sortedPeriodTx]);

  const filteredHistoryTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...data.transactions]
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (walletFilter !== 'all' && tx.walletId !== walletFilter && tx.toWalletId !== walletFilter)
          return false;
        if (q) {
          const catName = (categoryMap[tx.categoryId]?.name[lang] || '').toLowerCase();
          const noteMatch = tx.note.toLowerCase().includes(q);
          return catName.includes(q) || noteMatch;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [data.transactions, typeFilter, walletFilter, searchQuery, categoryMap, lang]);

  const analyticsSlices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const tx of periodTransactions) {
      if (tx.type === analyticsType) {
        map[tx.categoryId] = (map[tx.categoryId] || 0) + tx.amount;
      }
    }
    return Object.entries(map)
      .map(([id, value]) => {
        const cat = categoryMap[id];
        return {
          id,
          label: cat ? cat.name[lang] || cat.name.ckb : id,
          value,
          color: cat?.color || '#063b2d',
          icon: cat?.icon || 'MoreHorizontal',
        };
      })
      .sort((a, b) => b.value - a.value);
  }, [periodTransactions, analyticsType, categoryMap, lang]);

  const analyticsTotal = useMemo(
    () => analyticsSlices.reduce((s, item) => s + item.value, 0),
    [analyticsSlices]
  );

  const sixMonthTrend = useMemo(() => {
    const now = new Date();
    const points = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      let income = 0;
      let expense = 0;
      for (const tx of data.transactions) {
        if (tx.date.startsWith(ym)) {
          if (tx.type === 'income') income += tx.amount;
          if (tx.type === 'expense') expense += tx.amount;
        }
      }
      const label = `${d.getMonth() + 1}/${String(d.getFullYear()).slice(2)}`;
      points.push({ label, income, expense });
    }
    return points;
  }, [data.transactions]);

  const currentMonthSpending = useMemo(() => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const map: Record<string, number> = {};
    for (const tx of data.transactions) {
      if (tx.type === 'expense' && tx.date.startsWith(ym)) {
        map[tx.categoryId] = (map[tx.categoryId] || 0) + tx.amount;
      }
    }
    return map;
  }, [data.transactions]);

  const totalOwedToMe = useMemo(
    () =>
      (data.debts || [])
        .filter((d) => d.type === 'owed_to_me' && !d.isSettled)
        .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0),
    [data.debts]
  );

  const totalIOwe = useMemo(
    () =>
      (data.debts || [])
        .filter((d) => d.type === 'i_owe' && !d.isSettled)
        .reduce((s, d) => s + Math.max(0, d.amount - d.paidAmount), 0),
    [data.debts]
  );

  const filteredDebts = useMemo(() => {
    return (data.debts || []).filter((d) =>
      debtFilter === 'all' ? true : d.type === debtFilter
    );
  }, [data.debts, debtFilter]);

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDayOfWeek = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; day: number | null; inc: number; exp: number }> = [];

    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push({ dateKey: null, day: null, inc: 0, exp: 0 });
    }

    const pad = (n: number) => String(n).padStart(2, '0');
    for (let day = 1; day <= daysInMonth; day++) {
      const dateKey = `${year}-${pad(month + 1)}-${pad(day)}`;
      let inc = 0;
      let exp = 0;
      for (const tx of data.transactions) {
        if (getDateKey(tx.date) === dateKey) {
          if (tx.type === 'income') inc += tx.amount;
          if (tx.type === 'expense') exp += tx.amount;
        }
      }
      cells.push({ dateKey, day, inc, exp });
    }
    return cells;
  }, [calMonth, data.transactions]);

  const selectedDayTransactions = useMemo(
    () =>
      data.transactions
        .filter((tx) => getDateKey(tx.date) === selectedCalDate)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.transactions, selectedCalDate]
  );

  const activeWalletObj = useMemo(
    () => data.wallets.find((w) => w.id === selectedWalletId) || data.wallets[0],
    [data.wallets, selectedWalletId]
  );

  // Handlers
  const handleSaveTransaction = (tx: Transaction) => {
    setData((prev) => {
      const exists = prev.transactions.some((item) => item.id === tx.id);
      const transactions = exists
        ? prev.transactions.map((item) => (item.id === tx.id ? tx : item))
        : [tx, ...prev.transactions];
      return { ...prev, transactions, updatedAt: new Date().toISOString() };
    });
    showToast(t(lang, 'savedSuccess'));
  };

  const handleDeleteTransaction = (id: string) => {
    setData((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((tx) => tx.id !== id),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddCategory = (cat: Category) => {
    setData((prev) => ({
      ...prev,
      categories: [...prev.categories, cat],
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddWallet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWalletName.trim()) return;
    const bal = inputToIqd(Number(newWalletBalance) || 0, currency, exchangeRate);
    const created: Wallet = {
      id: generateId('wallet'),
      name: { ckb: newWalletName.trim(), ar: newWalletName.trim(), en: newWalletName.trim() },
      type: 'cash',
      initialBalance: bal,
      color: '#063b2d',
    };
    setData((prev) => ({ ...prev, wallets: [...prev.wallets, created] }));
    setSelectedWalletId(created.id);
    setNewWalletName('');
    setNewWalletBalance('');
    setShowWalletForm(false);
    showToast(t(lang, 'savedSuccess'));
  };

  const handleSaveBudget = (e: React.FormEvent) => {
    e.preventDefault();
    const limitIqd = inputToIqd(Number(budgetAmount) || 0, currency, exchangeRate);
    if (limitIqd <= 0) return;
    setData((prev) => {
      const others = prev.budgets.filter((b) => b.categoryId !== budgetCatId);
      const next: Budget[] = [...others, { categoryId: budgetCatId, monthlyLimit: limitIqd }];
      return { ...prev, budgets: next };
    });
    setBudgetAmount('');
    setShowBudgetForm(false);
    showToast(t(lang, 'savedSuccess'));
  };

  const handleAddDebt = (e: React.FormEvent) => {
    e.preventDefault();
    const amtIqd = inputToIqd(Number(debtAmount) || 0, currency, exchangeRate);
    const paidIqd = inputToIqd(Number(debtPaid) || 0, currency, exchangeRate);
    if (!debtPerson.trim() || amtIqd <= 0) return;
    const newItem: DebtItem = {
      id: generateId('debt'),
      type: debtType,
      personName: debtPerson.trim(),
      phone: debtPhone.trim() || undefined,
      amount: amtIqd,
      paidAmount: Math.min(amtIqd, Math.max(0, paidIqd)),
      date: new Date().toISOString().slice(0, 10),
      dueDate: debtDue || undefined,
      note: debtNote.trim(),
      isSettled: paidIqd >= amtIqd,
    };
    setData((prev) => ({
      ...prev,
      debts: [newItem, ...(prev.debts || [])],
      updatedAt: new Date().toISOString(),
    }));
    setDebtPerson('');
    setDebtPhone('');
    setDebtAmount('');
    setDebtPaid('');
    setDebtDue('');
    setDebtNote('');
    setShowDebtForm(false);
    showToast(t(lang, 'savedSuccess'));
  };

  const handleToggleDebtSettled = (id: string) => {
    setData((prev) => ({
      ...prev,
      debts: (prev.debts || []).map((d) =>
        d.id === id
          ? {
              ...d,
              isSettled: !d.isSettled,
              paidAmount: !d.isSettled ? d.amount : d.paidAmount,
            }
          : d
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleDeleteDebt = (id: string) => {
    setData((prev) => ({
      ...prev,
      debts: (prev.debts || []).filter((d) => d.id !== id),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleRecordDebtPayment = (debtId: string, payAmountIqd: number, walletId: string | null) => {
    const target = (data.debts || []).find((d) => d.id === debtId);
    if (!target) return;

    setData((prev) => {
      const updatedDebts = (prev.debts || []).map((d) => {
        if (d.id !== debtId) return d;
        const nextPaid = Math.min(d.amount, d.paidAmount + payAmountIqd);
        return {
          ...d,
          paidAmount: nextPaid,
          isSettled: nextPaid >= d.amount,
        };
      });

      let updatedTransactions = prev.transactions;
      if (walletId) {
        const linkedTx: Transaction = {
          id: generateId('tx'),
          type: target.type === 'owed_to_me' ? 'income' : 'expense',
          amount: payAmountIqd,
          categoryId: target.type === 'owed_to_me' ? 'other_inc' : 'other_exp',
          walletId,
          date: nowLocalDateTimeInput(),
          note: `${t(lang, 'debts')}: ${target.personName}`,
        };
        updatedTransactions = [linkedTx, ...prev.transactions];
      }

      return {
        ...prev,
        debts: updatedDebts,
        transactions: updatedTransactions,
        updatedAt: new Date().toISOString(),
      };
    });
    showToast(t(lang, 'savedSuccess'));
  };

  const handleAddRecurring = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = inputToIqd(Number(recAmount) || 0, currency, exchangeRate);
    if (!recTitle.trim() || amt <= 0) return;
    const rule: RecurringRule = {
      id: generateId('rec'),
      title: recTitle.trim(),
      type: 'expense',
      amount: amt,
      categoryId: recCatId,
      walletId: data.wallets[0]?.id || 'cash',
      dayOfMonth: Math.min(28, Math.max(1, Number(recDay) || 1)),
    };
    setData((prev) => ({ ...prev, recurring: [...prev.recurring, rule] }));
    setRecTitle('');
    setRecAmount('');
    showToast(t(lang, 'savedSuccess'));
  };

  const handleApplyRecurringForMonth = (rule: RecurringRule) => {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const pad = (n: number) => String(n).padStart(2, '0');
    const tx: Transaction = {
      id: generateId('tx'),
      type: rule.type,
      amount: rule.amount,
      categoryId: rule.categoryId,
      walletId: rule.walletId,
      date: `${ym}-${pad(rule.dayOfMonth)}T09:00`,
      note: rule.title,
    };
    setData((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      recurring: prev.recurring.map((r) =>
        r.id === rule.id ? { ...r, lastAppliedMonth: ym } : r
      ),
    }));
    showToast(t(lang, 'savedSuccess'));
  };

  const handleConnectDrive = async () => {
    if (!isFirebaseConfigured) {
      showToast(t(lang, 'firebaseNotice'));
      return;
    }
    setSyncing(true);
    try {
      const { user: fbUser, driveAccessToken } = await signInWithGoogleAndDrive();
      setUser({
        uid: fbUser.uid,
        email: fbUser.email || '',
        displayName: fbUser.displayName || 'User',
        photoURL: fbUser.photoURL || undefined,
        provider: 'google',
      });
      if (driveAccessToken) {
        setDriveToken(driveAccessToken);
        await syncDataToGoogleDrive(driveAccessToken, data);
        setLastSyncedAt(new Date().toLocaleTimeString());
        showToast(t(lang, 'connectedDrive'));
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Google Drive error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSyncDriveNow = async () => {
    if (!driveToken) {
      await handleConnectDrive();
      return;
    }
    setSyncing(true);
    try {
      await syncDataToGoogleDrive(driveToken, data);
      if (user && isFirebaseConfigured && user.provider !== 'local') {
        await saveUserDataToCloud(user.uid, data);
      }
      setLastSyncedAt(new Date().toLocaleTimeString());
      showToast(t(lang, 'cloudSynced'));
    } catch {
      await handleConnectDrive();
    } finally {
      setSyncing(false);
    }
  };

  const handleRestoreFromDrive = async () => {
    if (!driveToken) {
      await handleConnectDrive();
      return;
    }
    setSyncing(true);
    try {
      const restored = await restoreDataFromGoogleDrive(driveToken);
      if (restored && restored.transactions) {
        setData({
          ...EMPTY_APP_DATA,
          ...restored,
          debts: Array.isArray(restored.debts) ? restored.debts : [],
        });
        showToast(t(lang, 'savedSuccess'));
      } else {
        showToast('No backup file found on Google Drive yet.');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Restore failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    await logoutFirebase();
    setCloudLoaded(false);
    setUser(null);
    setDriveToken(null);
    localStorage.removeItem(USER_STORAGE_KEY);
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `my-expense-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppData;
        if (Array.isArray(parsed.transactions)) {
          setData({
            ...EMPTY_APP_DATA,
            ...parsed,
            debts: Array.isArray(parsed.debts) ? parsed.debts : [],
          });
          showToast(t(lang, 'savedSuccess'));
        }
      } catch {
        showToast('Invalid JSON backup file');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const renderTransactionRow = (tx: Transaction) => {
    const cat = categoryMap[tx.categoryId];
    const wallet = walletMap[tx.walletId];
    const toWallet = tx.toWalletId ? walletMap[tx.toWalletId] : undefined;
    const isIncome = tx.type === 'income';
    const isTransfer = tx.type === 'transfer';

    return (
      <div
        key={tx.id}
        onClick={() => {
          setEditingTx(tx);
          setTxModalOpen(true);
        }}
        className="group flex items-center justify-between gap-3 p-3.5 rounded-[22px] bg-white dark:bg-[#072019] border border-[#dcefe7] dark:border-[#123d31] hover:border-[#2ee89e] hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ backgroundColor: isTransfer ? '#063b2d' : cat?.color || '#096b50' }}
          >
            <CategoryIcon name={isTransfer ? 'ArrowLeftRight' : cat?.icon || 'MoreHorizontal'} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-extrabold text-sm text-[#052920] dark:text-emerald-50 truncate">
              {isTransfer
                ? `${wallet?.name[lang] || ''} → ${toWallet?.name[lang] || ''}`
                : cat?.name[lang] || cat?.name.ckb || t(lang, tx.type)}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-emerald-200/60 mt-0.5 truncate">
              {tx.note && <span className="truncate">{tx.note}</span>}
              {tx.note && <span>•</span>}
              <span className="shrink-0">{wallet?.name[lang] || wallet?.name.ckb}</span>
            </div>
          </div>
        </div>

        <div className="text-end shrink-0">
          <div
            dir="ltr"
            className={`font-extrabold text-sm tabular-nums ${
              isIncome
                ? 'text-[#059669] dark:text-[#2ee89e]'
                : isTransfer
                ? 'text-[#063b2d] dark:text-emerald-300'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isIncome ? '+' : isTransfer ? '' : '-'}
            {formatMoney(tx.amount, currency, exchangeRate, lang)}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums mt-0.5" dir="ltr">
            {tx.date.slice(11, 16)}
          </div>
        </div>
      </div>
    );
  };

  // Visitor Landing Page
  if (!user) {
    return (
      <>
        <LandingPage
          lang={lang}
          onGetStarted={() => setAuthModalOpen(true)}
          onSignIn={() => setAuthModalOpen(true)}
          onInstall={handleInstallClick}
          onChangeLang={(nextLang) =>
            setData((prev) => ({
              ...prev,
              settings: { ...prev.settings, language: nextLang },
            }))
          }
        />
        <Suspense fallback={null}>
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          lang={lang}
          onAuthSuccess={async (profile, token) => {
            setCloudLoaded(false);
            setUser(profile);
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
            if (token) {
              setDriveToken(token);
            }
            if (isFirebaseConfigured && profile.provider !== 'local') {
              try {
                const cloudData = await loadUserDataFromCloud(profile.uid);
                if (cloudData) {
                  setData({
                    ...EMPTY_APP_DATA,
                    ...cloudData,
                    debts: Array.isArray(cloudData.debts) ? cloudData.debts : [],
                    settings: { ...EMPTY_APP_DATA.settings, ...(cloudData.settings || {}) },
                  });
                  setLastSyncedAt(new Date().toLocaleTimeString());
                } else {
                  setData({ ...EMPTY_APP_DATA, settings: { ...EMPTY_APP_DATA.settings, language: lang } });
                }
                setCloudLoaded(true);
              } catch {
                // Keep existing state if offline; do not overwrite cloud
              }
            } else {
              setData({ ...EMPTY_APP_DATA, settings: { ...EMPTY_APP_DATA.settings, language: lang } });
            }
            showToast(t(lang, 'savedSuccess'));
          }}
        />
        </Suspense>
        {showInstallGuide && (
          <div className="fixed inset-0 z-50 bg-[#031712]/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-[#072019] max-w-sm w-full rounded-[28px] p-6 shadow-2xl border border-[#d6eee4] dark:border-[#123d31] space-y-4">
              <h3 className="font-extrabold text-base">{t(lang, 'installGuideTitle')}</h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-emerald-100/75">
                {t(lang, 'installGuideBody')}
              </p>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="w-full py-2.5 rounded-2xl bg-[#2ee89e] text-[#03261d] font-extrabold text-sm"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (data.settings.pinEnabled && (data.settings.pinHash || data.settings.pinCode.length === 4) && !isUnlocked) {
    return (
      <PinLockScreen
        correctPinHash={data.settings.pinHash}
        legacyPin={data.settings.pinCode}
        lang={lang}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const navItems: Array<{ id: TabType; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'home', label: t(lang, 'home'), icon: Home },
    { id: 'transactions', label: t(lang, 'transactions'), icon: ListOrdered },
    { id: 'analytics', label: t(lang, 'analytics'), icon: PieChart },
    { id: 'debts', label: t(lang, 'debts'), icon: HandCoins },
    { id: 'budgets', label: t(lang, 'budgets'), icon: WalletIcon },
  ];

  // Quick 8-Tile Fintech Category Grid for Home (Directly inspired by Screen 1)
  const quickTiles = [
    {
      label: t(lang, 'wallets'),
      icon: WalletIcon,
      onClick: () => setActiveTab('budgets'),
    },
    {
      label: t(lang, 'debts'),
      icon: HandCoins,
      onClick: () => setActiveTab('debts'),
    },
    {
      label: t(lang, 'analytics'),
      icon: PieChart,
      onClick: () => setActiveTab('analytics'),
    },
    {
      label: t(lang, 'printReport'),
      icon: Printer,
      onClick: () => setReportModalOpen(true),
    },
    {
      label: t(lang, 'income'),
      icon: ArrowDownLeft,
      onClick: () => {
        setEditingTx(null);
        setModalInitialType('income');
        setTxModalOpen(true);
      },
    },
    {
      label: t(lang, 'expense'),
      icon: ArrowUpRight,
      onClick: () => {
        setEditingTx(null);
        setModalInitialType('expense');
        setTxModalOpen(true);
      },
    },
    {
      label: t(lang, 'calendarView'),
      icon: CalendarIcon,
      onClick: () => {
        setTxViewMode('calendar');
        setActiveTab('transactions');
      },
    },
    {
      label: t(lang, 'settings'),
      icon: Settings,
      onClick: () => setActiveTab('settings'),
    },
  ];

  return (
    <div className="min-h-screen bg-[#eef9f4] dark:bg-[#03120e] text-[#052920] dark:text-emerald-50 flex">
      {/* DESKTOP SIDEBAR (Deep Forest Emerald matching mockup) */}
      <aside className="no-print hidden lg:flex flex-col w-72 shrink-0 fintech-dark-header text-white p-5 sticky top-0 h-screen shadow-2xl">
        <div className="flex items-center gap-3 mb-7">
          <BrandLogo size="md" />
          <div>
            <h1 className="font-extrabold text-lg leading-tight text-white">{t(lang, 'appName')}</h1>
            <p className="text-xs text-emerald-200/70">{t(lang, 'appSubtitle')}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTx(null);
            setModalInitialType('expense');
            setTxModalOpen(true);
          }}
          className="w-full py-3.5 px-4 rounded-2xl bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#2ee89e]/20 active:scale-[0.98] transition mb-6"
        >
          <Plus className="w-5 h-5" />
          {t(lang, 'addTransaction')}
        </button>

        <nav className="space-y-1.5 flex-1 overflow-y-auto">
          {[...navItems, { id: 'settings' as TabType, label: t(lang, 'settings'), icon: Settings }].map(
            (item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-bold transition ${
                    active
                      ? 'bg-white text-[#063b2d] shadow-md'
                      : 'text-emerald-100/80 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  {item.label}
                </button>
              );
            }
          )}
        </nav>

        <button
          type="button"
          onClick={() => setReportModalOpen(true)}
          className="w-full mb-2.5 py-2.5 px-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-emerald-50 text-xs font-bold flex items-center justify-center gap-2 transition"
        >
          <Printer className="w-4 h-4 text-[#2ee89e]" />
          {t(lang, 'printReport')}
        </button>

        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full mb-3 py-2.5 px-3.5 rounded-2xl bg-[#2ee89e]/15 hover:bg-[#2ee89e]/25 border border-[#2ee89e]/30 text-[#a7f3d0] text-xs font-bold flex items-center justify-center gap-2 transition"
        >
          <Smartphone className="w-4 h-4 text-[#2ee89e]" />
          {t(lang, 'installApp')}
        </button>

        {/* User Profile Card */}
        <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10 backdrop-blur-md space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#2ee89e] text-[#03261d] font-extrabold text-sm flex items-center justify-center shrink-0 overflow-hidden">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" />
              ) : (
                user.displayName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold truncate text-white">{user.displayName}</div>
              <div className="text-[11px] text-emerald-200/70 truncate">{user.email}</div>
            </div>
          </div>
          <div className="flex items-center justify-between text-[11px] text-[#2ee89e] font-bold">
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {driveToken ? t(lang, 'connectedDrive') : t(lang, 'cloudSynced')}
            </span>
            <button
              type="button"
              onClick={handleSyncDriveNow}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white"
              title={t(lang, 'syncNow')}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 flex flex-col min-w-0 pb-28 lg:pb-10">
        {/* TOP DARK EMERALD HERO HEADER (Curved Fintech Style) */}
        <header className="no-print fintech-dark-header text-white pt-4 pb-10 px-4 lg:px-8">
          <div className="max-w-6xl mx-auto space-y-5">
            {/* Greeting & Circular Translucent Action Buttons */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="lg:hidden">
                  <BrandLogo size="sm" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-emerald-200/75 font-medium">{getGreeting(lang)}</p>
                  <h2 className="font-extrabold text-base sm:text-lg text-white truncate">
                    {activeTab === 'home'
                      ? user.displayName
                      : activeTab === 'transactions'
                      ? t(lang, 'transactions')
                      : activeTab === 'analytics'
                      ? t(lang, 'analytics')
                      : activeTab === 'debts'
                      ? t(lang, 'debts')
                      : activeTab === 'budgets'
                      ? t(lang, 'budgets')
                      : t(lang, 'settings')}
                  </h2>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition"
                  title={t(lang, 'printReport')}
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setData((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                    }))
                  }
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition"
                >
                  {darkMode ? <Sun className="w-4 h-4 text-[#2ee89e]" /> : <Moon className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleSyncDriveNow}
                  className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition"
                  title={t(lang, 'syncNow')}
                >
                  <RefreshCw className={`w-4 h-4 text-[#2ee89e] ${syncing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('settings')}
                  className="lg:hidden w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-white transition"
                >
                  <Settings className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Balance Hero Block on Home Tab (Screen 1 Inspiration) */}
            {activeTab === 'home' && (
              <div className="pt-1 space-y-5">
                <div className="flex items-end justify-between gap-3 flex-wrap">
                  <div>
                    <p className="text-xs text-emerald-200/80 font-semibold">{t(lang, 'totalBalance')}</p>
                    <h3 dir="ltr" className="text-4xl sm:text-5xl font-extrabold tabular-nums tracking-tight mt-1 text-start">
                      {formatMoney(animatedTotalBalance, currency, exchangeRate, lang)}
                    </h3>
                  </div>

                  {/* Interactive Currency Selector Pill */}
                  <button
                    type="button"
                    onClick={() =>
                      setData((prev) => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          currency: prev.settings.currency === 'IQD' ? 'USD' : 'IQD',
                        },
                      }))
                    }
                    className="px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-extrabold text-emerald-50 transition"
                  >
                    {currency} ▾
                  </button>
                </div>

                {/* Action Pill Row matching Screen 1 (Dark Translucent + Soft Mint + More) */}
                <div className="flex items-center gap-2.5 max-w-xl">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setModalInitialType('expense');
                      setTxModalOpen(true);
                    }}
                    className="flex-1 py-3.5 px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
                  >
                    <ArrowDownLeft className="w-4 h-4 text-[#2ee89e]" />
                    {t(lang, 'expense')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setModalInitialType('transfer');
                      setTxModalOpen(true);
                    }}
                    className="flex-1 py-3.5 px-4 rounded-2xl bg-[#d1fae5] hover:bg-[#a7f3d0] text-[#042f24] font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/15 transition active:scale-[0.98]"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    {t(lang, 'transfer')}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingTx(null);
                      setModalInitialType('income');
                      setTxModalOpen(true);
                    }}
                    title={t(lang, 'income')}
                    className="w-12 h-12 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white shrink-0 transition"
                  >
                    <MoreVertical className="w-5 h-5" />
                  </button>
                </div>

                {/* Period Income & Expense Mini Summary Pills */}
                <div className="grid grid-cols-2 gap-3 max-w-xl pt-1">
                  <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-2.5 flex items-center justify-between">
                    <span className="text-xs text-emerald-200/80 font-semibold">{t(lang, 'totalIncome')}</span>
                    <span dir="ltr" className="text-sm font-extrabold text-[#2ee89e] tabular-nums">
                      {formatMoney(periodIncome, currency, exchangeRate, lang)}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-white/5 border border-white/10 px-4 py-2.5 flex items-center justify-between">
                    <span className="text-xs text-rose-200/80 font-semibold">{t(lang, 'totalExpense')}</span>
                    <span dir="ltr" className="text-sm font-extrabold text-rose-300 tabular-nums">
                      {formatMoney(periodExpense, currency, exchangeRate, lang)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* CURVED SOFT-MINT MAIN SHEET */}
        <main className="no-print flex-1 -mt-6 rounded-t-[32px] bg-[#eef9f4] dark:bg-[#03120e] px-4 lg:px-8 pt-6 pb-6">
          <div key={activeTab} className="max-w-6xl mx-auto space-y-6 animate-tab-in">
            {/* Period Switcher (Shared on Home & Analytics) */}
            {(activeTab === 'home' || activeTab === 'analytics') && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as PeriodType[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPeriod(p)}
                        className={`px-4 py-2 rounded-full text-xs font-extrabold shrink-0 transition ${
                          period === p
                            ? 'bg-[#063b2d] text-[#2ee89e] shadow-sm'
                            : 'bg-white dark:bg-[#072019] text-[#052920] dark:text-emerald-100/80 border border-[#d6eee4] dark:border-[#123d31]'
                        }`}
                      >
                        {t(lang, p)}
                      </button>
                    ))}
                  </div>
                </div>

                {period === 'custom' && (
                  <div className="grid grid-cols-2 gap-2.5 max-w-md">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        {t(lang, 'fromDate')}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="w-full px-3 py-2 rounded-2xl bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">
                        {t(lang, 'toDate')}
                      </label>
                      <input
                        type="date"
                        dir="ltr"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="w-full px-3 py-2 rounded-2xl bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-xs font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 1: HOME ==================== */}
            {activeTab === 'home' && (
              <div className="space-y-6">
                {/* 8-Tile Soft Mint Categories Grid (Screen 1 Inspiration) */}
                <section className="space-y-3">
                  <h3 className="font-extrabold text-base text-[#052920] dark:text-white">
                    {t(lang, 'category')}
                  </h3>
                  <div className="grid grid-cols-4 lg:grid-cols-8 gap-2.5 sm:gap-3">
                    {quickTiles.map((tile, idx) => {
                      const Icon = tile.icon;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={tile.onClick}
                          className="group rounded-[22px] bg-[#dff4eb] dark:bg-[#0a2a21] hover:bg-[#cceee0] dark:hover:bg-[#103c30] p-3.5 flex flex-col items-center justify-center gap-2 transition active:scale-95 border border-[#cdeadd] dark:border-[#144336]"
                        >
                          <div className="w-9 h-9 rounded-xl bg-white/80 dark:bg-[#063b2d] text-[#063b2d] dark:text-[#2ee89e] flex items-center justify-center shadow-sm group-hover:scale-105 transition">
                            <Icon className="w-4 h-4" />
                          </div>
                          <span className="text-[11px] font-extrabold text-[#052920] dark:text-emerald-50 truncate max-w-full">
                            {tile.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Highlighted Overview Cards (Screen 2 Lime-Green Hatched Progress Style) */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {/* Top Spending / Budget Card */}
                  <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-sm text-[#052920] dark:text-white">
                          {t(lang, 'topCategories')}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                          {t(lang, period)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('analytics')}
                        className="w-9 h-9 rounded-full bg-[#eef9f4] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e] flex items-center justify-center hover:scale-105 transition"
                      >
                        <ArrowUpRight className="w-4 h-4" />
                      </button>
                    </div>

                    {topExpenseCategories.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        {t(lang, 'noTransactions')}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {topExpenseCategories.map((item) => {
                          const pct = periodExpense > 0 ? Math.round((item.value / periodExpense) * 100) : 0;
                          return (
                            <div key={item.id} className="space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2 font-extrabold">
                                  <span
                                    className="w-7 h-7 rounded-xl text-white flex items-center justify-center"
                                    style={{ backgroundColor: item.category?.color || '#063b2d' }}
                                  >
                                    <CategoryIcon name={item.category?.icon || 'MoreHorizontal'} className="w-3.5 h-3.5" />
                                  </span>
                                  <span>{item.category?.name[lang] || item.id}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span dir="ltr" className="font-extrabold tabular-nums">
                                    {formatMoney(item.value, currency, exchangeRate, lang)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-[#042a20] text-[#2ee89e] text-[10px] font-extrabold tabular-nums">
                                    {pct}%
                                  </span>
                                </div>
                              </div>
                              <div className="h-3.5 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                                <div
                                  className="h-full rounded-full fintech-lime-bar animate-bar-grow transition-all duration-500"
                                  style={{ width: `${Math.max(pct, 6)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Debts Quick Card (Screen 2 Card Layout) */}
                  <div
                    onClick={() => setActiveTab('debts')}
                    className="cursor-pointer rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm hover:border-[#2ee89e] transition flex flex-col justify-between space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="font-extrabold text-sm text-[#052920] dark:text-white">
                          {t(lang, 'debts')}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-emerald-200/60">
                          {t(lang, 'netDebt')}
                        </p>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-[#eef9f4] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e] flex items-center justify-center">
                        <HandCoins className="w-4 h-4" />
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[10px] font-bold text-slate-400">{t(lang, 'owedToMe')}</div>
                        <div dir="ltr" className="text-sm font-extrabold text-[#059669] dark:text-[#2ee89e] tabular-nums mt-0.5 text-start">
                          {formatMoney(totalOwedToMe, currency, exchangeRate, lang)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-slate-400">{t(lang, 'iOwe')}</div>
                        <div dir="ltr" className="text-sm font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 text-start">
                          {formatMoney(totalIOwe, currency, exchangeRate, lang)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] font-bold text-slate-400">{t(lang, 'netDebt')}</div>
                        <div dir="ltr" className="text-sm font-extrabold tabular-nums mt-0.5 text-start">
                          {formatMoney(totalOwedToMe - totalIOwe, currency, exchangeRate, lang)}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="h-4 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                        <div
                          className="h-full rounded-full fintech-lime-bar animate-bar-grow transition-all duration-500"
                          style={{
                            width: `${
                              totalOwedToMe + totalIOwe > 0
                                ? Math.max(8, Math.round((totalOwedToMe / (totalOwedToMe + totalIOwe)) * 100))
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span>{(data.debts || []).filter((d) => !d.isSettled).length} {t(lang, 'active')}</span>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#042a20] text-white text-[10px]">
                          {t(lang, 'viewAll')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Recent Transactions */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-base text-[#052920] dark:text-white">
                      {t(lang, 'recentTransactions')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('transactions')}
                      className="text-xs font-extrabold text-[#065f46] dark:text-[#2ee89e] hover:underline"
                    >
                      {t(lang, 'viewAll')}
                    </button>
                  </div>

                  {groupedRecent.length === 0 ? (
                    <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-10 text-center space-y-2">
                      <Sparkles className="w-8 h-8 text-[#2ee89e] mx-auto" />
                      <p className="font-extrabold text-sm">{t(lang, 'noTransactions')}</p>
                      <p className="text-xs text-slate-400">{t(lang, 'noTransactionsHint')}</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {groupedRecent.map(([dateKey, list]) => (
                        <div key={dateKey} className="space-y-2">
                          <div className="text-xs font-extrabold text-slate-500 dark:text-emerald-200/60 px-1">
                            {formatFriendlyDate(dateKey, lang)}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {list.map(renderTransactionRow)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 2: TRANSACTIONS & CALENDAR ==================== */}
            {activeTab === 'transactions' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-emerald-700/50 absolute top-3.5 start-3.5" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t(lang, 'searchPlaceholder')}
                      className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-sm focus:outline-none focus:ring-2 focus:ring-[#2ee89e]"
                    />
                  </div>
                  <div className="flex items-center p-1 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] shrink-0">
                    <button
                      type="button"
                      onClick={() => setTxViewMode('list')}
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition ${
                        txViewMode === 'list'
                          ? 'bg-[#063b2d] text-[#2ee89e]'
                          : 'text-slate-600 dark:text-emerald-100/70'
                      }`}
                    >
                      <List className="w-4 h-4" />
                      {t(lang, 'listView')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setTxViewMode('calendar')}
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition ${
                        txViewMode === 'calendar'
                          ? 'bg-[#063b2d] text-[#2ee89e]'
                          : 'text-slate-600 dark:text-emerald-100/70'
                      }`}
                    >
                      <CalendarIcon className="w-4 h-4" />
                      {t(lang, 'calendarView')}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  {(['all', 'expense', 'income', 'transfer'] as const).map((tf) => (
                    <button
                      key={tf}
                      type="button"
                      onClick={() => setTypeFilter(tf)}
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition ${
                        typeFilter === tf
                          ? 'bg-[#063b2d] text-white'
                          : 'bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-slate-600 dark:text-emerald-100/80'
                      }`}
                    >
                      {t(lang, tf)}
                    </button>
                  ))}
                  <select
                    value={walletFilter}
                    onChange={(e) => setWalletFilter(e.target.value)}
                    className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-xs font-bold"
                  >
                    <option value="all">{t(lang, 'wallets')}: {t(lang, 'all')}</option>
                    {data.wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name[lang] || w.name.ckb}
                      </option>
                    ))}
                  </select>
                </div>

                {txViewMode === 'list' ? (
                  filteredHistoryTx.length === 0 ? (
                    <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-10 text-center text-sm text-slate-400">
                      {t(lang, 'noTransactions')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {filteredHistoryTx.map(renderTransactionRow)}
                    </div>
                  )
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-7 rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm">
                      <div className="flex items-center justify-between mb-4">
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                          }
                          className="p-2 rounded-full hover:bg-[#eef9f4] dark:hover:bg-[#0e362b]"
                        >
                          <ChevronRight className="w-5 h-5" />
                        </button>
                        <h3 className="font-extrabold text-sm tabular-nums" dir="ltr">
                          {calMonth.getFullYear()} - {String(calMonth.getMonth() + 1).padStart(2, '0')}
                        </h3>
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                          }
                          className="p-2 rounded-full hover:bg-[#eef9f4] dark:hover:bg-[#0e362b]"
                        >
                          <ChevronLeft className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-slate-400 mb-2">
                        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
                          <div key={i}>{d}</div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1">
                        {calendarDays.map((cell, idx) => {
                          if (!cell.dateKey) return <div key={idx} className="h-14" />;
                          const isSelected = selectedCalDate === cell.dateKey;
                          return (
                            <button
                              key={cell.dateKey}
                              type="button"
                              onClick={() => setSelectedCalDate(cell.dateKey!)}
                              className={`h-14 rounded-2xl p-1 flex flex-col items-center justify-between border text-xs transition ${
                                isSelected
                                  ? 'border-[#063b2d] dark:border-[#2ee89e] bg-[#dff4eb] dark:bg-[#0e382c]'
                                  : 'border-[#eaf6f0] dark:border-[#10362b] hover:bg-[#f4fbf7] dark:hover:bg-[#0b2a21]'
                              }`}
                            >
                              <span className="font-extrabold tabular-nums">{cell.day}</span>
                              <div className="flex flex-col items-center leading-none gap-0.5 w-full overflow-hidden">
                                {cell.inc > 0 && (
                                  <span className="text-[9px] font-bold text-emerald-600 dark:text-[#2ee89e] truncate max-w-full tabular-nums">
                                    +{Math.round(cell.inc / 1000)}k
                                  </span>
                                )}
                                {cell.exp > 0 && (
                                  <span className="text-[9px] font-bold text-rose-500 truncate max-w-full tabular-nums">
                                    -{Math.round(cell.exp / 1000)}k
                                  </span>
                                )}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="lg:col-span-5 space-y-3">
                      <h3 className="font-extrabold text-sm">
                        {t(lang, 'dayTransactions')} ({formatFriendlyDate(selectedCalDate, lang)})
                      </h3>
                      {selectedDayTransactions.length === 0 ? (
                        <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-8 text-center text-xs text-slate-400">
                          {t(lang, 'noTransactions')}
                        </div>
                      ) : (
                        <div className="space-y-2.5">{selectedDayTransactions.map(renderTransactionRow)}</div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 3: ANALYTICS ==================== */}
            {activeTab === 'analytics' && (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="inline-grid grid-cols-2 p-1 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31]">
                    <button
                      type="button"
                      onClick={() => setAnalyticsType('expense')}
                      className={`px-5 py-2 rounded-full text-xs font-extrabold transition ${
                        analyticsType === 'expense'
                          ? 'bg-rose-500 text-white shadow-sm'
                          : 'text-slate-600 dark:text-emerald-100/70'
                      }`}
                    >
                      {t(lang, 'expenseAnalysis')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAnalyticsType('income')}
                      className={`px-5 py-2 rounded-full text-xs font-extrabold transition ${
                        analyticsType === 'income'
                          ? 'bg-[#063b2d] text-[#2ee89e] shadow-sm'
                          : 'text-slate-600 dark:text-emerald-100/70'
                      }`}
                    >
                      {t(lang, 'incomeAnalysis')}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="px-4 py-2.5 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    {t(lang, 'printReport')}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-6 shadow-sm flex flex-col items-center justify-center">
                    <DonutChart
                      slices={analyticsSlices}
                      total={analyticsTotal}
                      currency={currency}
                      exchangeRate={exchangeRate}
                      lang={lang}
                      centerLabel={
                        analyticsType === 'expense' ? t(lang, 'totalExpense') : t(lang, 'totalIncome')
                      }
                    />
                  </div>

                  <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-6 shadow-sm">
                    <h3 className="font-extrabold text-sm mb-2">{t(lang, 'monthlyTrend')}</h3>
                    <BarChart
                      data={sixMonthTrend}
                      currency={currency}
                      exchangeRate={exchangeRate}
                      lang={lang}
                    />
                  </div>
                </div>

                <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4">
                  <h3 className="font-extrabold text-sm">{t(lang, 'categoryBreakdown')}</h3>
                  {analyticsSlices.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-6">{t(lang, 'noTransactions')}</p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {analyticsSlices.map((slice) => {
                        const pct = analyticsTotal > 0 ? Math.round((slice.value / analyticsTotal) * 100) : 0;
                        return (
                          <div key={slice.id} className="space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 font-extrabold">
                                <span
                                  className="w-8 h-8 rounded-xl text-white flex items-center justify-center"
                                  style={{ backgroundColor: slice.color }}
                                >
                                  <CategoryIcon name={slice.icon} className="w-4 h-4" />
                                </span>
                                <span>{slice.label}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span dir="ltr" className="font-extrabold tabular-nums">
                                  {formatMoney(slice.value, currency, exchangeRate, lang)}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-[#042a20] text-[#2ee89e] text-[10px] font-extrabold tabular-nums">
                                  {pct}%
                                </span>
                              </div>
                            </div>
                            <div className="h-3.5 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                              <div
                                className="h-full rounded-full fintech-lime-bar animate-bar-grow"
                                style={{ width: `${Math.max(pct, 5)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 4: DEBTS (Screen 2 Card Design) ==================== */}
            {activeTab === 'debts' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="rounded-[24px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm">
                    <div className="text-xs font-bold text-[#059669] dark:text-[#2ee89e]">
                      {t(lang, 'owedToMe')}
                    </div>
                    <div dir="ltr" className="text-2xl font-extrabold tabular-nums mt-1.5 text-start">
                      {formatMoney(totalOwedToMe, currency, exchangeRate, lang)}
                    </div>
                  </div>
                  <div className="rounded-[24px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm">
                    <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      {t(lang, 'iOwe')}
                    </div>
                    <div dir="ltr" className="text-2xl font-extrabold tabular-nums mt-1.5 text-start">
                      {formatMoney(totalIOwe, currency, exchangeRate, lang)}
                    </div>
                  </div>
                  <div className="rounded-[24px] fintech-dark-header text-white p-5 shadow-md">
                    <div className="text-xs font-bold text-emerald-200/80">{t(lang, 'netDebt')}</div>
                    <div dir="ltr" className="text-2xl font-extrabold text-[#2ee89e] tabular-nums mt-1.5 text-start">
                      {formatMoney(totalOwedToMe - totalIOwe, currency, exchangeRate, lang)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-1.5">
                    {(['all', 'owed_to_me', 'i_owe'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setDebtFilter(f)}
                        className={`px-4 py-2 rounded-full text-xs font-extrabold transition ${
                          debtFilter === f
                            ? 'bg-[#063b2d] text-[#2ee89e] shadow-sm'
                            : 'bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] text-slate-600 dark:text-emerald-100/80'
                        }`}
                      >
                        {f === 'all' ? t(lang, 'all') : t(lang, f)}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowDebtForm((v) => !v)}
                    className="px-5 py-2.5 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-[#2ee89e]/20"
                  >
                    <Plus className="w-4 h-4" />
                    {t(lang, 'addDebt')}
                  </button>
                </div>

                {showDebtForm && (
                  <form
                    onSubmit={handleAddDebt}
                    className="p-5 rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] shadow-sm space-y-3.5"
                  >
                    <div className="grid grid-cols-2 p-1 rounded-full bg-[#eef9f4] dark:bg-[#0b2b22] max-w-md">
                      <button
                        type="button"
                        onClick={() => setDebtType('owed_to_me')}
                        className={`py-2 rounded-full text-xs font-extrabold transition ${
                          debtType === 'owed_to_me'
                            ? 'bg-[#063b2d] text-[#2ee89e]'
                            : 'text-slate-600 dark:text-emerald-100/70'
                        }`}
                      >
                        {t(lang, 'owedToMe')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDebtType('i_owe')}
                        className={`py-2 rounded-full text-xs font-extrabold transition ${
                          debtType === 'i_owe'
                            ? 'bg-rose-500 text-white'
                            : 'text-slate-600 dark:text-emerald-100/70'
                        }`}
                      >
                        {t(lang, 'iOwe')}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        required
                        value={debtPerson}
                        onChange={(e) => setDebtPerson(e.target.value)}
                        placeholder={t(lang, 'personName')}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="tel"
                        dir="ltr"
                        value={debtPhone}
                        onChange={(e) => setDebtPhone(e.target.value)}
                        placeholder={t(lang, 'phone')}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="number"
                        required
                        dir="ltr"
                        value={debtAmount}
                        onChange={(e) => setDebtAmount(e.target.value)}
                        placeholder={`${t(lang, 'amount')} (${currency})`}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="number"
                        dir="ltr"
                        value={debtPaid}
                        onChange={(e) => setDebtPaid(e.target.value)}
                        placeholder={`${t(lang, 'paidAmount')} (${currency})`}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="date"
                        dir="ltr"
                        value={debtDue}
                        onChange={(e) => setDebtDue(e.target.value)}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="text"
                        value={debtNote}
                        onChange={(e) => setDebtNote(e.target.value)}
                        placeholder={t(lang, 'notePlaceholder')}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowDebtForm(false)}
                        className="px-4 py-2 rounded-full bg-[#eef9f4] dark:bg-[#0b2b22] text-xs font-bold"
                      >
                        {t(lang, 'cancel')}
                      </button>
                      <button
                        type="submit"
                        className="px-6 py-2 rounded-full bg-[#2ee89e] text-[#03261d] text-xs font-extrabold"
                      >
                        {t(lang, 'save')}
                      </button>
                    </div>
                  </form>
                )}

                {filteredDebts.length === 0 ? (
                  <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-10 text-center text-sm text-slate-400">
                    {t(lang, 'noDebts')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {filteredDebts.map((d) => {
                      const remaining = Math.max(0, d.amount - d.paidAmount);
                      const pct = d.amount > 0 ? Math.min(100, Math.round((d.paidAmount / d.amount) * 100)) : 0;
                      const isOwedToMe = d.type === 'owed_to_me';
                      return (
                        <div
                          key={d.id}
                          className={`rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4 transition ${
                            d.isSettled ? 'opacity-65' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-extrabold text-base">{d.personName}</h4>
                              <p className="text-[11px] text-slate-500 dark:text-emerald-200/60 mt-0.5">
                                {isOwedToMe ? t(lang, 'owedToMe') : t(lang, 'iOwe')}
                                {d.note ? ` • ${d.note}` : ''}
                              </p>
                              {d.phone && (
                                <a
                                  href={`tel:${d.phone}`}
                                  dir="ltr"
                                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#065f46] dark:text-[#2ee89e] mt-1 hover:underline"
                                >
                                  <Phone className="w-3 h-3" />
                                  {d.phone}
                                </a>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {!d.isSettled && (
                                <button
                                  type="button"
                                  onClick={() => setPayingDebt(d)}
                                  className="px-3 py-1.5 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-[11px] font-extrabold transition"
                                >
                                  {t(lang, 'recordPayment')}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleToggleDebtSettled(d.id)}
                                title={d.isSettled ? t(lang, 'markUnsettled') : t(lang, 'markSettled')}
                                className={`w-9 h-9 rounded-full flex items-center justify-center transition ${
                                  d.isSettled
                                    ? 'bg-[#2ee89e] text-[#03261d]'
                                    : 'bg-[#eef9f4] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e]'
                                }`}
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteDebt(d.id)}
                                className="w-9 h-9 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* 3-Column Metrics Row matching Screen 2 */}
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">{t(lang, 'amount')}</div>
                              <div dir="ltr" className="text-sm font-extrabold tabular-nums text-start">
                                {formatMoney(d.amount, currency, exchangeRate, lang)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">{t(lang, 'paidAmount')}</div>
                              <div dir="ltr" className="text-sm font-extrabold text-[#059669] dark:text-[#2ee89e] tabular-nums text-start">
                                {formatMoney(d.paidAmount, currency, exchangeRate, lang)}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] font-bold text-slate-400">{t(lang, 'dueDate')}</div>
                              <div dir="ltr" className="text-xs font-extrabold tabular-nums mt-0.5 text-start">
                                {d.dueDate || d.date}
                              </div>
                            </div>
                          </div>

                          {/* Signature Hatched Lime-Green Bar + Dark Pill Badge */}
                          <div className="space-y-2">
                            <div className="h-4 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  isOwedToMe ? 'fintech-lime-bar' : 'fintech-lime-bar-danger'
                                }`}
                                style={{ width: `${Math.max(pct, 6)}%` }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                              <span>{t(lang, 'remaining')}</span>
                              <span
                                dir="ltr"
                                className="px-2.5 py-0.5 rounded-full bg-[#042a20] text-[#2ee89e] text-[10px] font-extrabold tabular-nums"
                              >
                                {formatMoney(remaining, currency, exchangeRate, lang)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 5: BUDGETS & WALLETS (Screen 3 Frosted Mint Card Style) ==================== */}
            {activeTab === 'budgets' && (
              <div className="space-y-6">
                {/* Wallets Showcase (Screen 3 Frosted Mint Card + Details) */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <h3 className="font-extrabold text-base">{t(lang, 'wallets')}</h3>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(null);
                          setModalInitialType('transfer');
                          setTxModalOpen(true);
                        }}
                        className="px-4 py-2 rounded-full bg-[#dff4eb] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e] text-xs font-extrabold flex items-center gap-1.5"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5" />
                        {t(lang, 'transfer')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowWalletForm((v) => !v)}
                        className="px-4 py-2 rounded-full bg-[#2ee89e] text-[#03261d] text-xs font-extrabold flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t(lang, 'addWallet')}
                      </button>
                    </div>
                  </div>

                  {showWalletForm && (
                    <form
                      onSubmit={handleAddWallet}
                      className="p-4 rounded-[24px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                    >
                      <input
                        type="text"
                        required
                        value={newWalletName}
                        onChange={(e) => setNewWalletName(e.target.value)}
                        placeholder={t(lang, 'walletName')}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <input
                        type="number"
                        dir="ltr"
                        value={newWalletBalance}
                        onChange={(e) => setNewWalletBalance(e.target.value)}
                        placeholder={`${t(lang, 'initialBalance')} (${currency})`}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <button
                        type="submit"
                        className="py-2.5 rounded-2xl bg-[#2ee89e] text-[#03261d] font-extrabold text-sm"
                      >
                        {t(lang, 'save')}
                      </button>
                    </form>
                  )}

                  {/* Featured Frosted Mint Card (Screen 3) + Selector Pills */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {activeWalletObj && (
                      <div className="lg:col-span-6 fintech-wallet-card rounded-[28px] p-6 border border-[#bcebd7] dark:border-[#174d3e] shadow-md flex items-center justify-between gap-4 min-h-[185px]">
                        <div className="space-y-4">
                          <div className="text-sm font-extrabold uppercase tracking-wider text-[#063b2d] dark:text-[#2ee89e]">
                            {activeWalletObj.name[lang] || activeWalletObj.name.ckb}
                          </div>
                          <div>
                            <div className="text-[11px] font-bold text-slate-500 dark:text-emerald-200/60">
                              {t(lang, 'totalBalance')}
                            </div>
                            <div dir="ltr" className="text-3xl font-extrabold text-[#052920] dark:text-white tabular-nums mt-0.5 text-start">
                              {formatMoney(walletBalances[activeWalletObj.id] ?? 0, currency, exchangeRate, lang)}
                            </div>
                          </div>
                          <div className="flex items-center gap-4 text-xs font-bold text-slate-600 dark:text-emerald-200/70">
                            <span>{user.displayName}</span>
                            <span dir="ltr">•••• {activeWalletObj.id.slice(-4).toUpperCase()}</span>
                          </div>
                        </div>

                        {/* Contactless Vertical Pill Strip matching Screen 3 */}
                        <div className="w-11 h-28 rounded-2xl bg-[#b9f3d9]/70 dark:bg-[#134e3e] flex items-center justify-center text-[#063b2d] dark:text-[#2ee89e] shrink-0">
                          <Wifi className="w-5 h-5 rotate-90" />
                        </div>
                      </div>
                    )}

                    {/* Wallet Switcher Cards + Quick Transfer CTA */}
                    <div className="lg:col-span-6 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {data.wallets.map((w) => {
                          const isSelected = activeWalletObj?.id === w.id;
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => setSelectedWalletId(w.id)}
                              className={`p-3.5 rounded-[20px] border text-start transition ${
                                isSelected
                                  ? 'bg-white dark:bg-[#0b2e24] border-[#063b2d] dark:border-[#2ee89e] shadow-md'
                                  : 'bg-white/70 dark:bg-[#072019] border-[#d6eee4] dark:border-[#123d31]'
                              }`}
                            >
                              <div className="text-xs font-extrabold truncate">{w.name[lang] || w.name.ckb}</div>
                              <div dir="ltr" className="text-sm font-extrabold text-[#065f46] dark:text-[#2ee89e] tabular-nums mt-1 text-start">
                                {formatMoney(walletBalances[w.id] ?? 0, currency, exchangeRate, lang)}
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingTx(null);
                          setModalInitialType('transfer');
                          setTxModalOpen(true);
                        }}
                        className="w-full py-3.5 rounded-2xl bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] font-extrabold text-sm shadow-lg shadow-[#2ee89e]/20 transition"
                      >
                        {t(lang, 'transfer')}
                      </button>
                    </div>
                  </div>
                </section>

                {/* Monthly Budgets (Screen 2 Lime-Green Hatched Progress Style) */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-extrabold text-base">{t(lang, 'monthlyBudgets')}</h3>
                    <button
                      type="button"
                      onClick={() => setShowBudgetForm((v) => !v)}
                      className="px-4 py-2 rounded-full bg-[#063b2d] text-[#2ee89e] text-xs font-extrabold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t(lang, 'setBudget')}
                    </button>
                  </div>

                  {showBudgetForm && (
                    <form
                      onSubmit={handleSaveBudget}
                      className="p-4 rounded-[24px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                    >
                      <select
                        value={budgetCatId}
                        onChange={(e) => setBudgetCatId(e.target.value)}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm font-bold"
                      >
                        {data.categories
                          .filter((c) => c.type === 'expense')
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name[lang] || c.name.ckb}
                            </option>
                          ))}
                      </select>
                      <input
                        type="number"
                        required
                        dir="ltr"
                        value={budgetAmount}
                        onChange={(e) => setBudgetAmount(e.target.value)}
                        placeholder={`${t(lang, 'amount')} (${currency})`}
                        className="px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm"
                      />
                      <button
                        type="submit"
                        className="py-2.5 rounded-2xl bg-[#2ee89e] text-[#03261d] font-extrabold text-sm"
                      >
                        {t(lang, 'save')}
                      </button>
                    </form>
                  )}

                  {data.budgets.length === 0 ? (
                    <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-8 text-center text-xs text-slate-400">
                      {t(lang, 'noBudgets')}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {data.budgets.map((b) => {
                        const cat = categoryMap[b.categoryId];
                        const spent = currentMonthSpending[b.categoryId] || 0;
                        const pct = Math.min(100, Math.round((spent / b.monthlyLimit) * 100));
                        const rawPct = Math.round((spent / b.monthlyLimit) * 100);
                        const diff = b.monthlyLimit - spent;
                        const barCls =
                          rawPct >= 100
                            ? 'fintech-lime-bar-danger'
                            : rawPct >= 75
                            ? 'fintech-lime-bar-warn'
                            : 'fintech-lime-bar';

                        return (
                          <div
                            key={b.categoryId}
                            className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-3.5"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <span
                                  className="w-10 h-10 rounded-2xl text-white flex items-center justify-center"
                                  style={{ backgroundColor: cat?.color || '#063b2d' }}
                                >
                                  <CategoryIcon name={cat?.icon || 'MoreHorizontal'} className="w-4 h-4" />
                                </span>
                                <div>
                                  <div className="font-extrabold text-sm">{cat?.name[lang] || b.categoryId}</div>
                                  <div className="text-[11px] text-slate-400 tabular-nums" dir="ltr">
                                    {formatMoney(spent, currency, exchangeRate, lang)} /{' '}
                                    {formatMoney(b.monthlyLimit, currency, exchangeRate, lang)}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setData((prev) => ({
                                    ...prev,
                                    budgets: prev.budgets.filter((x) => x.categoryId !== b.categoryId),
                                  }))
                                }
                                className="p-2 rounded-full text-slate-400 hover:text-rose-500"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            <div className="h-4 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                              <div
                                className={`h-full rounded-full ${barCls} transition-all`}
                                style={{ width: `${Math.max(pct, 5)}%` }}
                              />
                            </div>

                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className={diff < 0 ? 'text-rose-500' : 'text-[#059669] dark:text-[#2ee89e]'}>
                                {diff >= 0
                                  ? `${t(lang, 'remaining')}: ${formatMoney(diff, currency, exchangeRate, lang)}`
                                  : `${t(lang, 'exceeded')} ${formatMoney(Math.abs(diff), currency, exchangeRate, lang)}`}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-full bg-[#042a20] text-[#2ee89e] text-[10px] font-extrabold tabular-nums">
                                {rawPct}%
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            )}

            {/* ==================== TAB 6: SETTINGS ==================== */}
            {activeTab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#dff4eb] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e] flex items-center justify-center">
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <h3 className="font-extrabold text-sm">{t(lang, 'accountAndSync')}</h3>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm truncate">{user.displayName}</div>
                      <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="px-3.5 py-2 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {t(lang, 'signOut')}
                    </button>
                  </div>

                  <div className="border-t border-[#e6f5ee] dark:border-[#123d31] pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold">{t(lang, 'googleDriveSync')}</span>
                      <span
                        className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full ${
                          driveToken
                            ? 'bg-[#042a20] text-[#2ee89e]'
                            : 'bg-[#eef9f4] text-slate-500 dark:bg-[#0b2b22]'
                        }`}
                      >
                        {driveToken ? t(lang, 'connectedDrive') : t(lang, 'notConnectedDrive')}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={handleSyncDriveNow}
                        className="py-2.5 px-3 rounded-2xl bg-[#2ee89e] text-[#03261d] text-xs font-extrabold flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                        {t(lang, 'syncNow')}
                      </button>
                      <button
                        type="button"
                        disabled={syncing}
                        onClick={handleRestoreFromDrive}
                        className="py-2.5 px-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs font-extrabold flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" />
                        {t(lang, 'restoreDrive')}
                      </button>
                    </div>

                    <label className="flex items-center justify-between text-xs font-bold cursor-pointer pt-1">
                      <span>{t(lang, 'autoSync')}</span>
                      <input
                        type="checkbox"
                        checked={data.settings.autoDriveSync}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, autoDriveSync: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 accent-[#063b2d] rounded"
                      />
                    </label>
                  </div>
                </div>

                <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4">
                  <h3 className="font-extrabold text-sm">{t(lang, 'general')}</h3>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5">
                        {t(lang, 'language')}
                      </label>
                      <select
                        value={lang}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, language: e.target.value as 'ckb' | 'ar' | 'en' },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm font-bold"
                      >
                        <option value="ckb">کوردی (سۆرانی)</option>
                        <option value="ar">العربية</option>
                        <option value="en">English</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5">
                        {t(lang, 'currency')}
                      </label>
                      <select
                        value={currency}
                        onChange={(e) =>
                          setData((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, currency: e.target.value as 'IQD' | 'USD' },
                          }))
                        }
                        className="w-full px-3 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm font-bold"
                      >
                        <option value="IQD">دیناری عێراقی (IQD)</option>
                        <option value="USD">دۆلاری ئەمریکی (USD)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-500 mb-1.5">
                      {t(lang, 'exchangeRate')}
                    </label>
                    <input
                      type="number"
                      dir="ltr"
                      value={exchangeRate}
                      onChange={(e) =>
                        setData((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, exchangeRate: Number(e.target.value) || 1500 },
                        }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#e6f5ee] dark:border-[#123d31]">
                    <div className="flex items-center gap-2 text-xs font-extrabold">
                      <Shield className="w-4 h-4 text-[#065f46] dark:text-[#2ee89e]" />
                      {t(lang, 'securityPin')}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (data.settings.pinEnabled) {
                          setData((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, pinEnabled: false, pinCode: '', pinHash: undefined },
                          }));
                        } else {
                          const pin = window.prompt(t(lang, 'setPinPrompt'));
                          if (pin && /^\d{4}$/.test(pin)) {
                            const hashed = await hashPin(pin);
                            setData((prev) => ({
                              ...prev,
                              settings: { ...prev.settings, pinEnabled: true, pinCode: '', pinHash: hashed },
                            }));
                            showToast(t(lang, 'savedSuccess'));
                          }
                        }
                      }}
                      className={`px-4 py-1.5 rounded-full text-xs font-extrabold ${
                        data.settings.pinEnabled
                          ? 'bg-[#042a20] text-[#2ee89e]'
                          : 'bg-[#eef9f4] dark:bg-[#0b2b22] text-slate-600 dark:text-emerald-100/70'
                      }`}
                    >
                      {data.settings.pinEnabled ? 'ON (••••)' : 'OFF'}
                    </button>
                  </div>
                </div>

                <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-4">
                  <div className="flex items-center gap-2">
                    <Repeat className="w-4 h-4 text-[#065f46] dark:text-[#2ee89e]" />
                    <h3 className="font-extrabold text-sm">{t(lang, 'recurringTitle')}</h3>
                  </div>

                  <form onSubmit={handleAddRecurring} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    <input
                      type="text"
                      required
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder={t(lang, 'note')}
                      className="col-span-2 px-3 py-2 rounded-xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-xs"
                    />
                    <select
                      value={recCatId}
                      onChange={(e) => setRecCatId(e.target.value)}
                      className="px-2.5 py-2 rounded-xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-xs"
                    >
                      {data.categories
                        .filter((c) => c.type === 'expense')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name[lang] || c.name.ckb}
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      required
                      dir="ltr"
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      placeholder={currency}
                      className="px-2.5 py-2 rounded-xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      max={28}
                      dir="ltr"
                      value={recDay}
                      onChange={(e) => setRecDay(e.target.value)}
                      placeholder={t(lang, 'dayOfMonth')}
                      className="px-2.5 py-2 rounded-xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-xs"
                    />
                    <button
                      type="submit"
                      className="py-2 rounded-xl bg-[#2ee89e] text-[#03261d] text-xs font-extrabold"
                    >
                      + {t(lang, 'save')}
                    </button>
                  </form>

                  <div className="space-y-2">
                    {data.recurring.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs"
                      >
                        <div>
                          <div className="font-extrabold">{r.title}</div>
                          <div className="text-slate-500 tabular-nums" dir="ltr">
                            {formatMoney(r.amount, currency, exchangeRate, lang)} • Day {r.dayOfMonth}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleApplyRecurringForMonth(r)}
                            className="px-3 py-1.5 rounded-full bg-[#063b2d] text-[#2ee89e] font-extrabold"
                          >
                            {t(lang, 'applyRecurring')}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setData((prev) => ({
                                ...prev,
                                recurring: prev.recurring.filter((x) => x.id !== r.id),
                              }))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-500"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm space-y-3">
                  <h3 className="font-extrabold text-sm">{t(lang, 'dataTools')}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setReportModalOpen(true)}
                      className="py-3 px-3 rounded-2xl bg-[#2ee89e] text-[#03261d] text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      {t(lang, 'printReport')}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const catLookup: Record<string, string> = {};
                        data.categories.forEach((c) => (catLookup[c.id] = c.name[lang] || c.name.ckb));
                        const walLookup: Record<string, string> = {};
                        data.wallets.forEach((w) => (walLookup[w.id] = w.name[lang] || w.name.ckb));
                        exportTransactionsToCsv(
                          data.transactions,
                          catLookup,
                          walLookup,
                          currency,
                          exchangeRate
                        );
                      }}
                      className="py-3 px-3 rounded-2xl bg-[#dff4eb] dark:bg-[#0e362b] text-[#063b2d] dark:text-[#2ee89e] text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      {t(lang, 'exportCsv')}
                    </button>

                    <button
                      type="button"
                      onClick={handleDownloadBackup}
                      className="py-3 px-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-4 h-4" />
                      {t(lang, 'backupJson')}
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="py-3 px-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs font-extrabold flex items-center justify-center gap-1.5"
                    >
                      <Upload className="w-4 h-4" />
                      {t(lang, 'restoreJson')}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json"
                      onChange={handleRestoreFile}
                      className="hidden"
                    />
                  </div>
                </div>

                {/* Wallets & Categories Manager */}
                <div className="lg:col-span-2 rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-5 shadow-sm grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <h3 className="font-extrabold text-sm">{t(lang, 'manageWallets')}</h3>
                    <div className="space-y-2 max-h-52 overflow-y-auto pe-1">
                      {data.wallets.map((w) => (
                        <div
                          key={w.id}
                          className="flex items-center justify-between p-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs"
                        >
                          <div className="font-extrabold">{w.name[lang] || w.name.ckb}</div>
                          <div className="flex items-center gap-2">
                            <span dir="ltr" className="font-bold tabular-nums text-[#065f46] dark:text-[#2ee89e]">
                              {formatMoney(walletBalances[w.id] ?? 0, currency, exchangeRate, lang)}
                            </span>
                            {data.wallets.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setData((prev) => ({
                                    ...prev,
                                    wallets: prev.wallets.filter((x) => x.id !== w.id),
                                  }))
                                }
                                className="p-1 text-slate-400 hover:text-rose-500"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="font-extrabold text-sm">{t(lang, 'manageCategories')}</h3>
                    <div className="space-y-2 max-h-52 overflow-y-auto pe-1">
                      {data.categories.map((c) => (
                        <div
                          key={c.id}
                          className="flex items-center justify-between p-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] text-xs"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className="w-7 h-7 rounded-xl text-white flex items-center justify-center"
                              style={{ backgroundColor: c.color }}
                            >
                              <CategoryIcon name={c.icon} className="w-3.5 h-3.5" />
                            </span>
                            <span className="font-extrabold">{c.name[lang] || c.name.ckb}</span>
                            <span className="text-[10px] text-slate-400">({t(lang, c.type)})</span>
                          </div>
                          {c.isCustom && (
                            <button
                              type="button"
                              onClick={() =>
                                setData((prev) => ({
                                  ...prev,
                                  categories: prev.categories.filter((x) => x.id !== c.id),
                                }))
                              }
                              className="p-1 text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* MOBILE FLOATING DARK EMERALD PILL NAVIGATION (Directly inspired by image_f63bed.png) */}
      <div className="no-print lg:hidden fixed bottom-3 inset-x-0 z-40 px-4 pointer-events-none">
        <nav className="pointer-events-auto max-w-md mx-auto rounded-full bg-[#053327]/95 backdrop-blur-md border border-white/10 shadow-2xl shadow-[#031f17]/40 px-3 py-2 flex items-center justify-between">
          {[
            { id: 'home' as TabType, label: t(lang, 'home'), icon: Home },
            { id: 'transactions' as TabType, label: t(lang, 'transactions'), icon: ListOrdered },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-label={item.label}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                  active
                    ? 'bg-white text-[#053327] shadow-md scale-105'
                    : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}

          {/* Center Electric Mint Add Button */}
          <button
            type="button"
            onClick={() => {
              setEditingTx(null);
              setModalInitialType('expense');
              setTxModalOpen(true);
            }}
            aria-label={t(lang, 'addTransaction')}
            className="w-12 h-12 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] flex items-center justify-center shadow-lg shadow-[#2ee89e]/35 active:scale-95 transition"
          >
            <Plus className="w-6 h-6 stroke-[2.6]" />
          </button>

          {[
            { id: 'debts' as TabType, label: t(lang, 'debts'), icon: HandCoins },
            { id: 'budgets' as TabType, label: t(lang, 'budgets'), icon: WalletIcon },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-label={item.label}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition-all ${
                  active
                    ? 'bg-white text-[#053327] shadow-md scale-105'
                    : 'text-emerald-100/70 hover:text-white'
                }`}
              >
                <Icon className="w-5 h-5" />
              </button>
            );
          })}
        </nav>
      </div>

      {/* MODALS */}
      <Suspense fallback={null}>
      <TransactionModal
        isOpen={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        editingTx={editingTx}
        initialType={modalInitialType}
        categories={data.categories}
        wallets={data.wallets}
        currency={currency}
        exchangeRate={exchangeRate}
        lang={lang}
        onSave={handleSaveTransaction}
        onDelete={handleDeleteTransaction}
        onAddCategory={handleAddCategory}
      />

      <PrintableReportModal
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        transactions={data.transactions}
        categories={data.categories}
        wallets={data.wallets}
        currency={currency}
        exchangeRate={exchangeRate}
        lang={lang}
      />

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        lang={lang}
        onAuthSuccess={(profile, token) => {
          setUser(profile);
          if (profile.provider === 'local') {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
          }
          if (token) {
            setDriveToken(token);
            syncDataToGoogleDrive(token, data).catch(() => {});
          }
          showToast(t(lang, 'savedSuccess'));
        }}
      />

      <DebtPaymentModal
        debt={payingDebt}
        wallets={data.wallets}
        currency={currency}
        exchangeRate={exchangeRate}
        lang={lang}
        onClose={() => setPayingDebt(null)}
        onConfirm={handleRecordDebtPayment}
      />
      </Suspense>

      {showInstallGuide && (
        <div className="no-print fixed inset-0 z-50 bg-[#031712]/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#072019] max-w-sm w-full rounded-[28px] p-6 shadow-2xl border border-[#d6eee4] dark:border-[#123d31] space-y-4">
            <h3 className="font-extrabold text-base">{t(lang, 'installGuideTitle')}</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-emerald-100/75">
              {t(lang, 'installGuideBody')}
            </p>
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-2xl bg-[#2ee89e] text-[#03261d] font-extrabold text-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="no-print fixed bottom-24 lg:bottom-6 start-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-full bg-[#042a20] border border-[#2ee89e]/30 text-[#2ee89e] text-xs font-extrabold shadow-xl animate-toast-pop">
          {toast}
        </div>
      )}
    </div>
  );
}
