import React, { useMemo, useState } from 'react';
import { X, Printer, Calendar } from 'lucide-react';
import { Category, Currency, Language, Transaction, Wallet } from '../types';
import { t } from '../i18n';
import { formatMoney } from '../utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  currency: Currency;
  exchangeRate: number;
  lang: Language;
}

type ReportScope = 'daily' | 'monthly' | 'yearly';

export const PrintableReportModal: React.FC<Props> = ({
  isOpen,
  onClose,
  transactions,
  categories,
  wallets,
  currency,
  exchangeRate,
  lang,
}) => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const [scope, setScope] = useState<ReportScope>('monthly');
  const [selectedDay, setSelectedDay] = useState(
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
  );
  const [selectedMonth, setSelectedMonth] = useState(
    `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
  );
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [walletFilter, setWalletFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  const catMap = useMemo(() => {
    const m: Record<string, Category> = {};
    categories.forEach((c) => (m[c.id] = c));
    return m;
  }, [categories]);

  const walMap = useMemo(() => {
    const m: Record<string, Wallet> = {};
    wallets.forEach((w) => (m[w.id] = w));
    return m;
  }, [wallets]);

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        const dateOk =
          scope === 'daily'
            ? tx.date.startsWith(selectedDay)
            : scope === 'monthly'
            ? tx.date.startsWith(selectedMonth)
            : tx.date.startsWith(selectedYear);
        if (!dateOk) return false;
        if (walletFilter !== 'all' && tx.walletId !== walletFilter && tx.toWalletId !== walletFilter)
          return false;
        if (categoryFilter !== 'all' && tx.categoryId !== categoryFilter) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [transactions, scope, selectedDay, selectedMonth, selectedYear, walletFilter, categoryFilter]);

  const totalIncome = useMemo(
    () => filtered.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0),
    [filtered]
  );

  const totalExpense = useMemo(
    () => filtered.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0),
    [filtered]
  );

  const net = totalIncome - totalExpense;

  const categorySummary = useMemo(() => {
    const totals: Record<string, { label: string; type: string; amount: number }> = {};
    for (const tx of filtered) {
      if (tx.type === 'transfer') continue;
      const key = `${tx.type}:${tx.categoryId}`;
      const cat = catMap[tx.categoryId];
      if (!totals[key]) {
        totals[key] = {
          label: cat ? cat.name[lang] || cat.name.ckb : tx.categoryId,
          type: tx.type,
          amount: 0,
        };
      }
      totals[key].amount += tx.amount;
    }
    return Object.values(totals).sort((a, b) => b.amount - a.amount);
  }, [filtered, catMap, lang]);

  const titleLabel =
    scope === 'daily'
      ? `${t(lang, 'dailyReport')} (${selectedDay})`
      : scope === 'monthly'
      ? `${t(lang, 'monthlyReport')} (${selectedMonth})`
      : `${t(lang, 'yearlyReport')} (${selectedYear})`;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 animate-fade-in bg-[#031712]/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-[#072019] w-full max-w-4xl max-h-[95vh] rounded-[30px] shadow-2xl border animate-sheet-up border-[#d6eee4] dark:border-[#123d31] flex flex-col overflow-hidden print-container">
        {/* Controls (hidden when printing) */}
        <div className="no-print fintech-dark-header text-white flex flex-wrap items-center justify-between gap-3 px-5 py-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#2ee89e]" />
            <h2 className="font-extrabold text-base">{t(lang, 'reportPreview')}</h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-xs font-extrabold flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              {t(lang, 'printNow')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scope, Date, Wallet & Category Filters (hidden when printing) */}
        <div className="no-print px-5 py-3 border-b border-[#d6eee4] dark:border-[#123d31] bg-[#eef9f4] dark:bg-[#0b2b22] flex flex-wrap items-center gap-2.5">
          <div className="inline-grid grid-cols-3 p-1 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537]">
            {(['daily', 'monthly', 'yearly'] as ReportScope[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition ${
                  scope === s
                    ? 'bg-[#063b2d] text-[#2ee89e]'
                    : 'text-slate-600 dark:text-emerald-100/70'
                }`}
              >
                {t(lang, s)}
              </button>
            ))}
          </div>

          {scope === 'daily' && (
            <input
              type="date"
              dir="ltr"
              value={selectedDay}
              onChange={(e) => setSelectedDay(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537] text-xs font-bold"
            />
          )}
          {scope === 'monthly' && (
            <input
              type="month"
              dir="ltr"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537] text-xs font-bold"
            />
          )}
          {scope === 'yearly' && (
            <input
              type="number"
              dir="ltr"
              min={2020}
              max={2099}
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-24 px-3 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537] text-xs font-bold"
            />
          )}

          <select
            value={walletFilter}
            onChange={(e) => setWalletFilter(e.target.value)}
            className="px-3 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537] text-xs font-bold"
          >
            <option value="all">{t(lang, 'wallets')}: {t(lang, 'all')}</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name[lang] || w.name.ckb}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-1.5 rounded-full bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#154537] text-xs font-bold"
          >
            <option value="all">{t(lang, 'category')}: {t(lang, 'all')}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name[lang] || c.name.ckb}
              </option>
            ))}
          </select>
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-6 sm:p-8 space-y-6 text-slate-900 bg-white">
          <div className="flex items-start justify-between border-b-2 border-[#063b2d] pb-4">
            <div>
              <h1 className="text-2xl font-extrabold text-[#063b2d]">{t(lang, 'appName')}</h1>
              <p className="text-sm font-bold text-slate-700 mt-1">{titleLabel}</p>
            </div>
            <div className="text-end text-xs text-slate-500">
              <div>{t(lang, 'printedAt')}</div>
              <div dir="ltr" className="font-semibold tabular-nums mt-0.5">
                {new Date().toLocaleDateString()} {new Date().toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <div className="text-xs font-bold text-emerald-800">{t(lang, 'totalIncome')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-emerald-900 tabular-nums mt-1 text-start">
                {formatMoney(totalIncome, currency, exchangeRate, lang)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <div className="text-xs font-bold text-rose-800">{t(lang, 'totalExpense')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-rose-900 tabular-nums mt-1 text-start">
                {formatMoney(totalExpense, currency, exchangeRate, lang)}
              </div>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-[#eef9f4] p-4">
              <div className="text-xs font-bold text-[#063b2d]">{t(lang, 'netResult')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-[#042a20] tabular-nums mt-1 text-start">
                {formatMoney(net, currency, exchangeRate, lang)}
              </div>
            </div>
          </div>

          {/* Category Summary Breakdown */}
          {categorySummary.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-extrabold text-[#063b2d] uppercase tracking-wide">
                {t(lang, 'categorySummary')}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {categorySummary.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between text-xs"
                  >
                    <span className="font-bold truncate">{item.label}</span>
                    <span
                      dir="ltr"
                      className={`font-extrabold tabular-nums ${
                        item.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {formatMoney(item.amount, currency, exchangeRate, lang)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Transactions Table */}
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              {t(lang, 'noTransactions')}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#eef9f4] text-[#052920]">
                  <th className="p-2.5 text-start border border-slate-200">#</th>
                  <th className="p-2.5 text-start border border-slate-200">{t(lang, 'date')}</th>
                  <th className="p-2.5 text-start border border-slate-200">{t(lang, 'type')}</th>
                  <th className="p-2.5 text-start border border-slate-200">{t(lang, 'category')}</th>
                  <th className="p-2.5 text-start border border-slate-200">{t(lang, 'wallet')}</th>
                  <th className="p-2.5 text-start border border-slate-200">{t(lang, 'note')}</th>
                  <th className="p-2.5 text-end border border-slate-200">{t(lang, 'amount')}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((tx, idx) => {
                  const cat = catMap[tx.categoryId];
                  const wal = walMap[tx.walletId];
                  return (
                    <tr key={tx.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : ''}>
                      <td className="p-2 border border-slate-200 tabular-nums">{idx + 1}</td>
                      <td className="p-2 border border-slate-200 tabular-nums" dir="ltr">
                        {tx.date.replace('T', ' ').slice(0, 16)}
                      </td>
                      <td className="p-2 border border-slate-200 font-semibold">
                        <span
                          className={
                            tx.type === 'income'
                              ? 'text-emerald-700'
                              : tx.type === 'expense'
                              ? 'text-rose-700'
                              : 'text-teal-700'
                          }
                        >
                          {t(lang, tx.type)}
                        </span>
                      </td>
                      <td className="p-2 border border-slate-200">
                        {tx.type === 'transfer' ? t(lang, 'transfer') : cat?.name[lang] || tx.categoryId}
                      </td>
                      <td className="p-2 border border-slate-200">
                        {wal?.name[lang] || tx.walletId}
                      </td>
                      <td className="p-2 border border-slate-200">{tx.note || '-'}</td>
                      <td
                        dir="ltr"
                        className={`p-2 border border-slate-200 text-end font-bold tabular-nums ${
                          tx.type === 'income' ? 'text-emerald-700' : tx.type === 'expense' ? 'text-rose-700' : 'text-teal-700'
                        }`}
                      >
                        {formatMoney(tx.amount, currency, exchangeRate, lang)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};
