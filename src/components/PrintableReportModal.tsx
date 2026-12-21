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
        if (scope === 'daily') return tx.date.startsWith(selectedDay);
        if (scope === 'monthly') return tx.date.startsWith(selectedMonth);
        return tx.date.startsWith(selectedYear);
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [transactions, scope, selectedDay, selectedMonth, selectedYear]);

  const totalIncome = useMemo(
    () => filtered.filter((tx) => tx.type === 'income').reduce((s, tx) => s + tx.amount, 0),
    [filtered]
  );

  const totalExpense = useMemo(
    () => filtered.filter((tx) => tx.type === 'expense').reduce((s, tx) => s + tx.amount, 0),
    [filtered]
  );

  const net = totalIncome - totalExpense;

  const titleLabel =
    scope === 'daily'
      ? `${t(lang, 'dailyReport')} (${selectedDay})`
      : scope === 'monthly'
      ? `${t(lang, 'monthlyReport')} (${selectedMonth})`
      : `${t(lang, 'yearlyReport')} (${selectedYear})`;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[95vh] rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden print-container">
        {/* Controls (hidden when printing) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-teal-600" />
            <h2 className="font-bold text-base text-slate-900 dark:text-white">
              {t(lang, 'reportPreview')}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-4 h-4" />
              {t(lang, 'printNow')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scope & Date Pickers (hidden when printing) */}
        <div className="no-print px-5 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-3">
          <div className="inline-grid grid-cols-3 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            {(['daily', 'monthly', 'yearly'] as ReportScope[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setScope(s)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                  scope === s
                    ? 'bg-white dark:bg-slate-700 text-teal-700 dark:text-teal-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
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
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          )}
          {scope === 'monthly' && (
            <input
              type="month"
              dir="ltr"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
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
              className="w-28 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-semibold"
            />
          )}
        </div>

        {/* Printable Document Body */}
        <div className="overflow-y-auto p-6 sm:p-8 space-y-6 text-slate-900 bg-white">
          <div className="flex items-start justify-between border-b-2 border-teal-600 pb-4">
            <div>
              <h1 className="text-2xl font-extrabold text-teal-800">{t(lang, 'appName')}</h1>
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
              <div className="text-xs font-bold text-emerald-700">{t(lang, 'totalIncome')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-emerald-800 tabular-nums mt-1 text-start">
                {formatMoney(totalIncome, currency, exchangeRate, lang)}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <div className="text-xs font-bold text-rose-700">{t(lang, 'totalExpense')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-rose-800 tabular-nums mt-1 text-start">
                {formatMoney(totalExpense, currency, exchangeRate, lang)}
              </div>
            </div>
            <div className="rounded-2xl border border-teal-200 bg-teal-50 p-4">
              <div className="text-xs font-bold text-teal-700">{t(lang, 'netResult')}</div>
              <div dir="ltr" className="text-lg font-extrabold text-teal-900 tabular-nums mt-1 text-start">
                {formatMoney(net, currency, exchangeRate, lang)}
              </div>
            </div>
          </div>

          {/* Table */}
          {filtered.length === 0 ? (
            <div className="text-center py-10 text-sm text-slate-400 border border-dashed border-slate-200 rounded-2xl">
              {t(lang, 'noTransactions')}
            </div>
          ) : (
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700">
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
