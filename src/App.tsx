import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { t } from './i18n';
import {
  calculateWalletBalances,
  exportTransactionsToCsv,
  filterTransactionsByPeriod,
  formatFriendlyDate,
  formatMoney,
  generateId,
  getDateKey,
  inputToIqd,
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
import { DonutChart } from './components/DonutChart';
import { BarChart } from './components/BarChart';
import { TransactionModal } from './components/TransactionModal';
import { AuthModal } from './components/AuthModal';
import { PinLockScreen } from './components/PinLockScreen';
import { PrintableReportModal } from './components/PrintableReportModal';

const STORAGE_KEY = 'my_expense_app_data_v1';
const USER_STORAGE_KEY = 'my_expense_local_user_v1';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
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
      // Fallback to defaults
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
  const [guestMode, setGuestMode] = useState(false);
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

    if (user && isFirebaseConfigured && user.provider !== 'local') {
      const timer = setTimeout(() => {
        saveUserDataToCloud(user.uid, data)
          .then(() => setLastSyncedAt(new Date().toLocaleTimeString()))
          .catch(() => {});
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [data, user]);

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
          if (cloudData && cloudData.transactions) {
            setData((prev) => ({
              ...prev,
              ...cloudData,
              debts: Array.isArray(cloudData.debts) ? cloudData.debts : prev.debts,
              settings: { ...prev.settings, ...(cloudData.settings || {}) },
            }));
          }
        } catch {
          // Keep local data if offline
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
          color: cat?.color || '#64748b',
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

  // Debt totals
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
      color: '#0d9488',
    };
    setData((prev) => ({ ...prev, wallets: [...prev.wallets, created] }));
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
        className="group flex items-center justify-between gap-3 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 hover:border-teal-200 dark:hover:border-teal-800 hover:shadow-sm transition cursor-pointer"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-sm"
            style={{ backgroundColor: isTransfer ? '#0f766e' : cat?.color || '#64748b' }}
          >
            <CategoryIcon name={isTransfer ? 'ArrowLeftRight' : cat?.icon || 'MoreHorizontal'} className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-slate-900 dark:text-slate-100 truncate">
              {isTransfer
                ? `${wallet?.name[lang] || ''} → ${toWallet?.name[lang] || ''}`
                : cat?.name[lang] || cat?.name.ckb || t(lang, tx.type)}
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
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
                ? 'text-emerald-600 dark:text-emerald-400'
                : isTransfer
                ? 'text-teal-600 dark:text-teal-400'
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

  if (!user && !guestMode) {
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
        <AuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          lang={lang}
          onAuthSuccess={(profile, token) => {
            setUser(profile);
            setData({ ...EMPTY_APP_DATA, settings: { ...EMPTY_APP_DATA.settings, language: lang } });
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(profile));
            if (token) {
              setDriveToken(token);
            }
            showToast(t(lang, 'savedSuccess'));
          }}
        />
        {showInstallGuide && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-900 max-w-sm w-full rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4">
              <h3 className="font-bold text-base">{t(lang, 'installGuideTitle')}</h3>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {t(lang, 'installGuideBody')}
              </p>
              <button
                type="button"
                onClick={() => setShowInstallGuide(false)}
                className="w-full py-2.5 rounded-xl bg-teal-600 text-white font-bold text-sm"
              >
                OK
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (data.settings.pinEnabled && data.settings.pinCode.length === 4 && !isUnlocked) {
    return (
      <PinLockScreen
        correctPin={data.settings.pinCode}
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

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* DESKTOP SIDEBAR */}
      <aside className="no-print hidden lg:flex flex-col w-72 shrink-0 bg-white dark:bg-slate-900 border-e border-slate-200/80 dark:border-slate-800 p-5 sticky top-0 h-screen">
        <div className="flex items-center gap-3 mb-7">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-teal-700 text-white flex items-center justify-center shadow-lg shadow-teal-600/20">
            <WalletIcon className="w-6 h-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg leading-tight text-slate-900 dark:text-white">
              {t(lang, 'appName')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'appSubtitle')}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingTx(null);
            setModalInitialType('expense');
            setTxModalOpen(true);
          }}
          className="w-full py-3 px-4 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-teal-600/20 active:scale-[0.98] transition mb-5"
        >
          <Plus className="w-5 h-5" />
          {t(lang, 'addTransaction')}
        </button>

        <nav className="space-y-1 flex-1 overflow-y-auto">
          {[...navItems, { id: 'settings' as TabType, label: t(lang, 'settings'), icon: Settings }].map(
            (item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm font-bold transition ${
                    active
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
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
          className="w-full mb-2.5 py-2.5 px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-2 hover:bg-slate-200/70 transition"
        >
          <Printer className="w-4 h-4 text-teal-600" />
          {t(lang, 'printReport')}
        </button>

        <button
          type="button"
          onClick={handleInstallClick}
          className="w-full mb-3 py-2.5 px-3.5 rounded-2xl border border-teal-200 dark:border-teal-800/70 bg-teal-50/50 dark:bg-teal-950/30 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-2 hover:bg-teal-100/60 transition"
        >
          <Smartphone className="w-4 h-4" />
          {t(lang, 'installApp')}
        </button>

        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-100 dark:border-slate-800">
          {user ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-teal-600 text-white font-bold text-sm flex items-center justify-center shrink-0 overflow-hidden">
                  {user.photoURL ? (
                    <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" />
                  ) : (
                    user.displayName.charAt(0).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold truncate text-slate-900 dark:text-white">
                    {user.displayName}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                </div>
              </div>
              <div className="flex items-center justify-between text-[11px] text-teal-600 dark:text-teal-400 font-semibold">
                <span className="flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {driveToken ? t(lang, 'connectedDrive') : t(lang, 'cloudSynced')}
                </span>
                <button
                  type="button"
                  onClick={handleSyncDriveNow}
                  className="p-1 rounded-lg hover:bg-teal-100 dark:hover:bg-teal-900/50"
                  title={t(lang, 'syncNow')}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAuthModalOpen(true)}
              className="w-full py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 hover:border-teal-400 transition"
            >
              <LogIn className="w-4 h-4 text-teal-600" />
              {t(lang, 'signIn')} / Gmail
            </button>
          )}
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div className="flex-1 flex flex-col min-w-0 pb-24 lg:pb-8">
        <header className="no-print sticky top-0 z-30 bg-[#F7F8FA]/85 dark:bg-slate-950/85 backdrop-blur-md border-b border-slate-200/60 dark:border-slate-800/80 px-4 lg:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="lg:hidden w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shadow-sm">
                <WalletIcon className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-extrabold text-base sm:text-lg text-slate-900 dark:text-white leading-tight">
                  {activeTab === 'home'
                    ? t(lang, 'appName')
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
                {lastSyncedAt && (
                  <p className="text-[11px] text-teal-600 dark:text-teal-400 font-medium">
                    {t(lang, 'lastSynced')}: {lastSyncedAt}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportModalOpen(true)}
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-teal-600 dark:text-teal-400 hover:border-teal-300 transition"
                title={t(lang, 'printReport')}
              >
                <Printer className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleInstallClick}
                className="lg:hidden p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-teal-600 dark:text-teal-400"
                title={t(lang, 'installApp')}
              >
                <Smartphone className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setData((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, darkMode: !prev.settings.darkMode },
                  }))
                }
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-300 transition"
              >
                {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => (user ? setActiveTab('settings') : setAuthModalOpen(true))}
                className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-teal-300 transition"
                title={t(lang, 'accountAndSync')}
              >
                <Cloud className={`w-4 h-4 ${user ? 'text-teal-600 dark:text-teal-400' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="lg:hidden p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="no-print flex-1 max-w-6xl w-full mx-auto px-4 lg:px-8 py-5 space-y-6">
          {(activeTab === 'home' || activeTab === 'analytics') && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as PeriodType[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPeriod(p)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold shrink-0 transition ${
                        period === p
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-slate-800'
                      }`}
                    >
                      {t(lang, p)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setReportModalOpen(true)}
                  className="px-3.5 py-2 rounded-2xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5 hover:bg-teal-50 dark:hover:bg-teal-950/40 transition"
                >
                  <Printer className="w-4 h-4" />
                  {t(lang, 'printReport')}
                </button>
              </div>

              {period === 'custom' && (
                <div className="grid grid-cols-2 gap-2.5 max-w-md">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {t(lang, 'fromDate')}
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                      {t(lang, 'toDate')}
                    </label>
                    <input
                      type="date"
                      dir="ltr"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 1: HOME */}
          {activeTab === 'home' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <div className="lg:col-span-7 rounded-3xl bg-gradient-to-br from-teal-700 via-teal-600 to-emerald-600 text-white p-6 shadow-xl shadow-teal-700/15 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-teal-100 text-xs font-semibold">{t(lang, 'totalBalance')}</p>
                      <h3 dir="ltr" className="text-3xl sm:text-4xl font-extrabold tabular-nums mt-1.5 text-start">
                        {formatMoney(totalNetBalance, currency, exchangeRate, lang)}
                      </h3>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-white/15 text-xs font-bold backdrop-blur-sm">
                      {currency}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mt-6">
                    <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5">
                      <div className="flex items-center gap-1.5 text-emerald-100 text-xs font-semibold">
                        <span className="w-6 h-6 rounded-full bg-emerald-400/25 flex items-center justify-center">
                          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-200" />
                        </span>
                        {t(lang, 'totalIncome')}
                      </div>
                      <div dir="ltr" className="text-lg sm:text-xl font-extrabold tabular-nums mt-1.5 text-start">
                        {formatMoney(periodIncome, currency, exchangeRate, lang)}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/15 backdrop-blur-sm p-3.5">
                      <div className="flex items-center gap-1.5 text-rose-100 text-xs font-semibold">
                        <span className="w-6 h-6 rounded-full bg-rose-400/25 flex items-center justify-center">
                          <ArrowUpRight className="w-3.5 h-3.5 text-rose-200" />
                        </span>
                        {t(lang, 'totalExpense')}
                      </div>
                      <div dir="ltr" className="text-lg sm:text-xl font-extrabold tabular-nums mt-1.5 text-start">
                        {formatMoney(periodExpense, currency, exchangeRate, lang)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                      {t(lang, 'topCategories')}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('analytics')}
                      className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                    >
                      {t(lang, 'analytics')}
                    </button>
                  </div>

                  {topExpenseCategories.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center text-xs text-slate-400 py-8">
                      {t(lang, 'noTransactions')}
                    </div>
                  ) : (
                    <div className="space-y-3.5">
                      {topExpenseCategories.map((item) => {
                        const pct = periodExpense > 0 ? Math.round((item.value / periodExpense) * 100) : 0;
                        return (
                          <div key={item.id} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <div className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200">
                                <span
                                  className="w-7 h-7 rounded-xl text-white flex items-center justify-center"
                                  style={{ backgroundColor: item.category?.color || '#64748b' }}
                                >
                                  <CategoryIcon name={item.category?.icon || 'MoreHorizontal'} className="w-3.5 h-3.5" />
                                </span>
                                {item.category?.name[lang] || item.id}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="font-extrabold tabular-nums text-slate-900 dark:text-white" dir="ltr">
                                  {formatMoney(item.value, currency, exchangeRate, lang)}
                                </span>
                                <span className="text-[11px] font-semibold text-slate-400 tabular-nums">
                                  {pct}%
                                </span>
                              </div>
                            </div>
                            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: item.category?.color || '#0f766e',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Debts Summary Banner */}
              <div
                onClick={() => setActiveTab('debts')}
                className="cursor-pointer grid grid-cols-1 sm:grid-cols-2 gap-3.5"
              >
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 flex items-center justify-between hover:border-emerald-300 transition">
                  <div>
                    <div className="text-xs font-bold text-slate-500">{t(lang, 'owedToMe')}</div>
                    <div dir="ltr" className="text-lg font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5 text-start">
                      {formatMoney(totalOwedToMe, currency, exchangeRate, lang)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                    <HandCoins className="w-5 h-5" />
                  </div>
                </div>
                <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-4 flex items-center justify-between hover:border-rose-300 transition">
                  <div>
                    <div className="text-xs font-bold text-slate-500">{t(lang, 'iOwe')}</div>
                    <div dir="ltr" className="text-lg font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5 text-start">
                      {formatMoney(totalIOwe, currency, exchangeRate, lang)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center">
                    <HandCoins className="w-5 h-5" />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t(lang, 'recentTransactions')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('transactions')}
                    className="text-xs font-bold text-teal-600 dark:text-teal-400 hover:underline"
                  >
                    {t(lang, 'viewAll')}
                  </button>
                </div>

                {groupedRecent.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-10 text-center">
                    <p className="font-bold text-slate-700 dark:text-slate-200">{t(lang, 'noTransactions')}</p>
                    <p className="text-xs text-slate-400 mt-1">{t(lang, 'noTransactionsHint')}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {groupedRecent.map(([dateKey, list]) => (
                      <div key={dateKey} className="space-y-2">
                        <div className="text-xs font-bold text-slate-500 dark:text-slate-400 px-1">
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

          {/* TAB 2: TRANSACTIONS & CALENDAR */}
          {activeTab === 'transactions' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute top-3.5 start-3.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t(lang, 'searchPlaceholder')}
                    className="w-full ps-10 pe-4 py-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>
                <div className="flex items-center p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shrink-0">
                  <button
                    type="button"
                    onClick={() => setTxViewMode('list')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      txViewMode === 'list'
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <List className="w-4 h-4" />
                    {t(lang, 'listView')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTxViewMode('calendar')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                      txViewMode === 'calendar'
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 dark:text-slate-300'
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
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                      typeFilter === tf
                        ? 'bg-slate-900 dark:bg-teal-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {t(lang, tf)}
                  </button>
                ))}
                <select
                  value={walletFilter}
                  onChange={(e) => setWalletFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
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
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                    {t(lang, 'noTransactions')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {filteredHistoryTx.map(renderTransactionRow)}
                  </div>
                )
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm">
                    <div className="flex items-center justify-between mb-4">
                      <button
                        type="button"
                        onClick={() =>
                          setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))
                        }
                        className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <h3 className="font-bold text-sm tabular-nums" dir="ltr">
                        {calMonth.getFullYear()} - {String(calMonth.getMonth() + 1).padStart(2, '0')}
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))
                        }
                        className="p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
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
                            className={`h-14 rounded-xl p-1 flex flex-col items-center justify-between border text-xs transition ${
                              isSelected
                                ? 'border-teal-500 bg-teal-50 dark:bg-teal-950/60'
                                : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <span className="font-bold tabular-nums">{cell.day}</span>
                            <div className="flex flex-col items-center leading-none gap-0.5 w-full overflow-hidden">
                              {cell.inc > 0 && (
                                <span className="text-[9px] font-bold text-emerald-600 dark:text-emerald-400 truncate max-w-full tabular-nums">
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
                    <h3 className="font-bold text-sm text-slate-700 dark:text-slate-200">
                      {t(lang, 'dayTransactions')} ({formatFriendlyDate(selectedCalDate, lang)})
                    </h3>
                    {selectedDayTransactions.length === 0 ? (
                      <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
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

          {/* TAB 3: ANALYTICS */}
          {activeTab === 'analytics' && (
            <div className="space-y-5">
              <div className="inline-grid grid-cols-2 p-1 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAnalyticsType('expense')}
                  className={`px-5 py-2 rounded-xl text-xs font-bold transition ${
                    analyticsType === 'expense'
                      ? 'bg-rose-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(lang, 'expenseAnalysis')}
                </button>
                <button
                  type="button"
                  onClick={() => setAnalyticsType('income')}
                  className={`px-5 py-2 rounded-xl text-xs font-bold transition ${
                    analyticsType === 'income'
                      ? 'bg-emerald-500 text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(lang, 'incomeAnalysis')}
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 shadow-sm flex flex-col items-center justify-center">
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

                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 shadow-sm">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white mb-2">
                    {t(lang, 'monthlyTrend')}
                  </h3>
                  <BarChart
                    data={sixMonthTrend}
                    currency={currency}
                    exchangeRate={exchangeRate}
                    lang={lang}
                  />
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-sm text-slate-900 dark:text-white">
                  {t(lang, 'categoryBreakdown')}
                </h3>
                {analyticsSlices.length === 0 ? (
                  <p className="text-xs text-slate-400 text-center py-6">{t(lang, 'noTransactions')}</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {analyticsSlices.map((slice) => {
                      const pct = analyticsTotal > 0 ? Math.round((slice.value / analyticsTotal) * 100) : 0;
                      return (
                        <div key={slice.id} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <div className="flex items-center gap-2 font-bold">
                              <span
                                className="w-8 h-8 rounded-xl text-white flex items-center justify-center"
                                style={{ backgroundColor: slice.color }}
                              >
                                <CategoryIcon name={slice.icon} className="w-4 h-4" />
                              </span>
                              <span>{slice.label}</span>
                            </div>
                            <div className="text-end">
                              <div dir="ltr" className="font-extrabold tabular-nums">
                                {formatMoney(slice.value, currency, exchangeRate, lang)}
                              </div>
                              <div className="text-[11px] text-slate-400 tabular-nums">{pct}%</div>
                            </div>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: slice.color }}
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

          {/* TAB 4: DEBTS (قەرزەکان) */}
          {activeTab === 'debts' && (
            <div className="space-y-5">
              {/* Summary KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-100 dark:border-emerald-900/50 p-5 shadow-sm">
                  <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {t(lang, 'owedToMe')}
                  </div>
                  <div dir="ltr" className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1.5 text-start">
                    {formatMoney(totalOwedToMe, currency, exchangeRate, lang)}
                  </div>
                </div>
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-rose-100 dark:border-rose-900/50 p-5 shadow-sm">
                  <div className="text-xs font-bold text-rose-600 dark:text-rose-400">
                    {t(lang, 'iOwe')}
                  </div>
                  <div dir="ltr" className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1.5 text-start">
                    {formatMoney(totalIOwe, currency, exchangeRate, lang)}
                  </div>
                </div>
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-teal-100 dark:border-teal-900/50 p-5 shadow-sm">
                  <div className="text-xs font-bold text-teal-600 dark:text-teal-400">
                    {t(lang, 'netDebt')}
                  </div>
                  <div dir="ltr" className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1.5 text-start">
                    {formatMoney(totalOwedToMe - totalIOwe, currency, exchangeRate, lang)}
                  </div>
                </div>
              </div>

              {/* Filter & Add Button */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-1.5">
                  {(['all', 'owed_to_me', 'i_owe'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDebtFilter(f)}
                      className={`px-3.5 py-2 rounded-2xl text-xs font-bold transition ${
                        debtFilter === f
                          ? 'bg-teal-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f === 'all' ? t(lang, 'all') : t(lang, f)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setShowDebtForm((v) => !v)}
                  className="px-4 py-2 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  {t(lang, 'addDebt')}
                </button>
              </div>

              {/* Inline New Debt Form */}
              {showDebtForm && (
                <form
                  onSubmit={handleAddDebt}
                  className="p-5 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3"
                >
                  <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 max-w-md">
                    <button
                      type="button"
                      onClick={() => setDebtType('owed_to_me')}
                      className={`py-2 rounded-xl text-xs font-bold transition ${
                        debtType === 'owed_to_me'
                          ? 'bg-emerald-500 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {t(lang, 'owedToMe')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebtType('i_owe')}
                      className={`py-2 rounded-xl text-xs font-bold transition ${
                        debtType === 'i_owe'
                          ? 'bg-rose-500 text-white'
                          : 'text-slate-600 dark:text-slate-300'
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
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="tel"
                      dir="ltr"
                      value={debtPhone}
                      onChange={(e) => setDebtPhone(e.target.value)}
                      placeholder={t(lang, 'phone')}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="number"
                      required
                      dir="ltr"
                      value={debtAmount}
                      onChange={(e) => setDebtAmount(e.target.value)}
                      placeholder={`${t(lang, 'amount')} (${currency})`}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="number"
                      dir="ltr"
                      value={debtPaid}
                      onChange={(e) => setDebtPaid(e.target.value)}
                      placeholder={`${t(lang, 'paidAmount')} (${currency})`}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="date"
                      dir="ltr"
                      value={debtDue}
                      onChange={(e) => setDebtDue(e.target.value)}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="text"
                      value={debtNote}
                      onChange={(e) => setDebtNote(e.target.value)}
                      placeholder={t(lang, 'notePlaceholder')}
                      className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDebtForm(false)}
                      className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold"
                    >
                      {t(lang, 'cancel')}
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
                    >
                      {t(lang, 'save')}
                    </button>
                  </div>
                </form>
              )}

              {/* Debts List */}
              {filteredDebts.length === 0 ? (
                <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-10 text-center text-sm text-slate-400">
                  {t(lang, 'noDebts')}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {filteredDebts.map((d) => {
                    const remaining = Math.max(0, d.amount - d.paidAmount);
                    const pct = d.amount > 0 ? Math.min(100, Math.round((d.paidAmount / d.amount) * 100)) : 0;
                    const isOwedToMe = d.type === 'owed_to_me';
                    return (
                      <div
                        key={d.id}
                        className={`rounded-3xl bg-white dark:bg-slate-900 border p-5 shadow-sm space-y-3 transition ${
                          d.isSettled
                            ? 'opacity-70 border-slate-200 dark:border-slate-800'
                            : isOwedToMe
                            ? 'border-emerald-100 dark:border-emerald-900/50'
                            : 'border-rose-100 dark:border-rose-900/50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                                {d.personName}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                  d.isSettled
                                    ? 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                                    : isOwedToMe
                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                }`}
                              >
                                {d.isSettled ? t(lang, 'settled') : isOwedToMe ? t(lang, 'owedToMe') : t(lang, 'iOwe')}
                              </span>
                            </div>
                            {d.phone && (
                              <a
                                href={`tel:${d.phone}`}
                                dir="ltr"
                                className="inline-flex items-center gap-1 text-[11px] text-teal-600 dark:text-teal-400 mt-1 hover:underline"
                              >
                                <Phone className="w-3 h-3" />
                                {d.phone}
                              </a>
                            )}
                            {d.note && (
                              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{d.note}</p>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleToggleDebtSettled(d.id)}
                              title={d.isSettled ? t(lang, 'markUnsettled') : t(lang, 'markSettled')}
                              className={`p-2 rounded-xl transition ${
                                d.isSettled
                                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/50'
                                  : 'bg-slate-100 text-slate-500 hover:text-emerald-600 dark:bg-slate-800'
                              }`}
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDebt(d.id)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500">
                              {t(lang, 'remaining')}:{' '}
                              <strong
                                dir="ltr"
                                className={`tabular-nums ${isOwedToMe ? 'text-emerald-600' : 'text-rose-600'}`}
                              >
                                {formatMoney(remaining, currency, exchangeRate, lang)}
                              </strong>
                            </span>
                            <span dir="ltr" className="font-bold tabular-nums text-slate-600 dark:text-slate-300">
                              {formatMoney(d.paidAmount, currency, exchangeRate, lang)} /{' '}
                              {formatMoney(d.amount, currency, exchangeRate, lang)}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${isOwedToMe ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {d.dueDate && (
                          <div className="text-[11px] text-slate-400 flex items-center justify-between">
                            <span>{t(lang, 'dueDate')}</span>
                            <span dir="ltr" className="font-semibold tabular-nums">
                              {d.dueDate}
                            </span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: BUDGETS & WALLETS */}
          {activeTab === 'budgets' && (
            <div className="space-y-6">
              <section className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t(lang, 'wallets')}
                  </h3>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingTx(null);
                        setModalInitialType('transfer');
                        setTxModalOpen(true);
                      }}
                      className="px-3.5 py-2 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      {t(lang, 'transfer')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowWalletForm((v) => !v)}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t(lang, 'addWallet')}
                    </button>
                  </div>
                </div>

                {showWalletForm && (
                  <form
                    onSubmit={handleAddWallet}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newWalletName}
                      onChange={(e) => setNewWalletName(e.target.value)}
                      placeholder={t(lang, 'walletName')}
                      className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <input
                      type="number"
                      dir="ltr"
                      value={newWalletBalance}
                      onChange={(e) => setNewWalletBalance(e.target.value)}
                      placeholder={`${t(lang, 'initialBalance')} (${currency})`}
                      className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <button
                      type="submit"
                      className="py-2 rounded-xl bg-teal-600 text-white font-bold text-sm"
                    >
                      {t(lang, 'save')}
                    </button>
                  </form>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {data.wallets.map((w) => {
                    const bal = walletBalances[w.id] ?? 0;
                    return (
                      <div
                        key={w.id}
                        className="rounded-3xl p-5 text-white shadow-md flex flex-col justify-between min-h-[124px]"
                        style={{
                          background: `linear-gradient(135deg, ${w.color}, ${w.color}dd)`,
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-white/85">
                            {w.name[lang] || w.name.ckb}
                          </span>
                          <WalletIcon className="w-4 h-4 text-white/80" />
                        </div>
                        <div dir="ltr" className="text-xl font-extrabold tabular-nums mt-4 text-start">
                          {formatMoney(bal, currency, exchangeRate, lang)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">
                    {t(lang, 'monthlyBudgets')}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowBudgetForm((v) => !v)}
                    className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {t(lang, 'setBudget')}
                  </button>
                </div>

                {showBudgetForm && (
                  <form
                    onSubmit={handleSaveBudget}
                    className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
                  >
                    <select
                      value={budgetCatId}
                      onChange={(e) => setBudgetCatId(e.target.value)}
                      className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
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
                      className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm"
                    />
                    <button
                      type="submit"
                      className="py-2 rounded-xl bg-teal-600 text-white font-bold text-sm"
                    >
                      {t(lang, 'save')}
                    </button>
                  </form>
                )}

                {data.budgets.length === 0 ? (
                  <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-8 text-center text-xs text-slate-400">
                    {t(lang, 'noBudgets')}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {data.budgets.map((b) => {
                      const cat = categoryMap[b.categoryId];
                      const spent = currentMonthSpending[b.categoryId] || 0;
                      const pct = Math.min(100, Math.round((spent / b.monthlyLimit) * 100));
                      const rawPct = Math.round((spent / b.monthlyLimit) * 100);
                      const diff = b.monthlyLimit - spent;
                      const barColor =
                        rawPct >= 100 ? 'bg-rose-500' : rawPct >= 75 ? 'bg-amber-500' : 'bg-emerald-500';

                      return (
                        <div
                          key={b.categoryId}
                          className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-3"
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-9 h-9 rounded-xl text-white flex items-center justify-center"
                                style={{ backgroundColor: cat?.color || '#0f766e' }}
                              >
                                <CategoryIcon name={cat?.icon || 'MoreHorizontal'} className="w-4 h-4" />
                              </span>
                              <div>
                                <div className="font-bold text-sm">{cat?.name[lang] || b.categoryId}</div>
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
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full rounded-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
                          </div>

                          <div className="flex items-center justify-between text-xs font-semibold">
                            <span className={diff < 0 ? 'text-rose-500' : 'text-emerald-600 dark:text-emerald-400'}>
                              {diff >= 0
                                ? `${t(lang, 'remaining')}: ${formatMoney(diff, currency, exchangeRate, lang)}`
                                : `${t(lang, 'exceeded')} ${formatMoney(Math.abs(diff), currency, exchangeRate, lang)}`}
                            </span>
                            <span className="text-slate-500 tabular-nums">{rawPct}%</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 6: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 flex items-center justify-center">
                    <HardDrive className="w-5 h-5" />
                  </div>
                  <h3 className="font-bold text-sm">{t(lang, 'accountAndSync')}</h3>
                </div>

                {user ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-bold text-sm truncate">{user.displayName}</div>
                      <div className="text-xs text-slate-500 truncate">{user.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={handleSignOut}
                      className="px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 text-xs font-bold flex items-center gap-1.5 shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      {t(lang, 'signOut')}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="w-full py-3 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" />
                    {t(lang, 'signIn')} / {t(lang, 'signUp')}
                  </button>
                )}

                <div className="border-t border-slate-100 dark:border-slate-800 pt-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {t(lang, 'googleDriveSync')}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        driveToken
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800'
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
                      className="py-2.5 px-3 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                      {t(lang, 'syncNow')}
                    </button>
                    <button
                      type="button"
                      disabled={syncing}
                      onClick={handleRestoreFromDrive}
                      className="py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      {t(lang, 'restoreDrive')}
                    </button>
                  </div>

                  <label className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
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
                      className="w-4 h-4 accent-teal-600 rounded"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <h3 className="font-bold text-sm">{t(lang, 'general')}</h3>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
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
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
                    >
                      <option value="ckb">کوردی (سۆرانی)</option>
                      <option value="ar">العربية</option>
                      <option value="en">English</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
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
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
                    >
                      <option value="IQD">دیناری عێراقی (IQD)</option>
                      <option value="USD">دۆلاری ئەمریکی (USD)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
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
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm tabular-nums"
                  />
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Shield className="w-4 h-4 text-teal-600" />
                    {t(lang, 'securityPin')}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (data.settings.pinEnabled) {
                        setData((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, pinEnabled: false, pinCode: '' },
                        }));
                      } else {
                        const pin = window.prompt(t(lang, 'setPinPrompt'));
                        if (pin && /^\d{4}$/.test(pin)) {
                          setData((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, pinEnabled: true, pinCode: pin },
                          }));
                          showToast(t(lang, 'savedSuccess'));
                        }
                      }
                    }}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold ${
                      data.settings.pinEnabled
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {data.settings.pinEnabled ? 'ON (••••)' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <Repeat className="w-4 h-4 text-teal-600" />
                  <h3 className="font-bold text-sm">{t(lang, 'recurringTitle')}</h3>
                </div>

                <form onSubmit={handleAddRecurring} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  <input
                    type="text"
                    required
                    value={recTitle}
                    onChange={(e) => setRecTitle(e.target.value)}
                    placeholder={t(lang, 'note')}
                    className="col-span-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <select
                    value={recCatId}
                    onChange={(e) => setRecCatId(e.target.value)}
                    className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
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
                    className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <input
                    type="number"
                    min={1}
                    max={28}
                    dir="ltr"
                    value={recDay}
                    onChange={(e) => setRecDay(e.target.value)}
                    placeholder={t(lang, 'dayOfMonth')}
                    className="px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs"
                  />
                  <button
                    type="submit"
                    className="py-2 rounded-xl bg-teal-600 text-white text-xs font-bold"
                  >
                    + {t(lang, 'save')}
                  </button>
                </form>

                <div className="space-y-2">
                  {data.recurring.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 text-xs"
                    >
                      <div>
                        <div className="font-bold">{r.title}</div>
                        <div className="text-slate-500 tabular-nums" dir="ltr">
                          {formatMoney(r.amount, currency, exchangeRate, lang)} • Day {r.dayOfMonth}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleApplyRecurringForMonth(r)}
                          className="px-2.5 py-1.5 rounded-lg bg-teal-600 text-white font-bold"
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

              <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-5 shadow-sm space-y-3">
                <h3 className="font-bold text-sm">{t(lang, 'dataTools')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setReportModalOpen(true)}
                    className="py-3 px-3 rounded-2xl bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1.5"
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
                    className="py-3 px-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    {t(lang, 'exportCsv')}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="py-3 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-4 h-4" />
                    {t(lang, 'backupJson')}
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="py-3 px-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5"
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
            </div>
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION + CENTER FAB */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-1">
        <div className="max-w-lg mx-auto grid grid-cols-5 items-center h-16">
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
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
                  active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[60px]">{item.label}</span>
              </button>
            );
          })}

          <div className="flex justify-center -mt-7">
            <button
              type="button"
              onClick={() => {
                setEditingTx(null);
                setModalInitialType('expense');
                setTxModalOpen(true);
              }}
              aria-label={t(lang, 'addTransaction')}
              className="w-14 h-14 rounded-full bg-teal-600 hover:bg-teal-700 text-white flex items-center justify-center shadow-xl shadow-teal-600/35 ring-4 ring-[#F7F8FA] dark:ring-slate-950 active:scale-95 transition"
            >
              <Plus className="w-7 h-7" />
            </button>
          </div>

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
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition ${
                  active ? 'text-teal-600 dark:text-teal-400' : 'text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[60px]">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* MODALS */}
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

      {showInstallGuide && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 max-w-sm w-full rounded-3xl p-6 shadow-2xl border border-slate-100 dark:border-slate-800 space-y-4">
            <h3 className="font-bold text-base">{t(lang, 'installGuideTitle')}</h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {t(lang, 'installGuideBody')}
            </p>
            <button
              type="button"
              onClick={() => setShowInstallGuide(false)}
              className="w-full py-2.5 rounded-xl bg-teal-600 text-white font-bold text-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="no-print fixed bottom-20 lg:bottom-6 start-1/2 -translate-x-1/2 z-50 px-5 py-2.5 rounded-2xl bg-slate-900 dark:bg-teal-600 text-white text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
