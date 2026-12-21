import React, { useEffect, useState } from 'react';
import { X, Delete, Plus, Trash2, Check, ArrowLeftRight } from 'lucide-react';
import {
  Category,
  Currency,
  Language,
  Transaction,
  TransactionType,
  Wallet,
} from '../types';
import { t } from '../i18n';
import {
  generateId,
  inputToIqd,
  iqdToDisplayNumber,
  nowLocalDateTimeInput,
} from '../utils';
import { AVAILABLE_ICON_NAMES, CategoryIcon } from './CategoryIcon';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editingTx: Transaction | null;
  initialType?: TransactionType;
  categories: Category[];
  wallets: Wallet[];
  currency: Currency;
  exchangeRate: number;
  lang: Language;
  onSave: (tx: Transaction) => void;
  onDelete?: (id: string) => void;
  onAddCategory: (cat: Category) => void;
}

const COLORS = ['#0f766e', '#10b981', '#3b82f6', '#8b5cf6', '#f97316', '#ef4444', '#ec4899', '#eab308'];

function evaluateMathExpression(expr: string): number {
  const clean = expr.replace(/[^0-9.+\-*/]/g, '');
  if (!clean) return 0;
  try {
    const tokens = clean.match(/(\d+\.?\d*|[+\-*/])/g);
    if (!tokens || tokens.length === 0) return 0;

    const pass1: (number | string)[] = [];
    let i = 0;
    while (i < tokens.length) {
      const tok = tokens[i];
      if ((tok === '*' || tok === '/') && pass1.length > 0 && i + 1 < tokens.length) {
        const left = Number(pass1.pop());
        const right = Number(tokens[i + 1]);
        if (tok === '*') pass1.push(left * right);
        else pass1.push(right !== 0 ? left / right : left);
        i += 2;
      } else {
        pass1.push(tok === '+' || tok === '-' ? tok : Number(tok));
        i += 1;
      }
    }

    let result = typeof pass1[0] === 'number' ? pass1[0] : 0;
    for (let j = 1; j < pass1.length; j += 2) {
      const op = pass1[j];
      const val = Number(pass1[j + 1] ?? 0);
      if (op === '+') result += val;
      if (op === '-') result -= val;
    }
    return Number.isFinite(result) && result > 0 ? result : 0;
  } catch {
    return 0;
  }
}

export const TransactionModal: React.FC<Props> = ({
  isOpen,
  onClose,
  editingTx,
  initialType = 'expense',
  categories,
  wallets,
  currency,
  exchangeRate,
  lang,
  onSave,
  onDelete,
  onAddCategory,
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [expr, setExpr] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState(wallets[0]?.id || 'cash');
  const [toWalletId, setToWalletId] = useState(wallets[1]?.id || wallets[0]?.id || 'bank');
  const [date, setDate] = useState(nowLocalDateTimeInput());
  const [note, setNote] = useState('');
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(COLORS[0]);
  const [newCatIcon, setNewCatIcon] = useState(AVAILABLE_ICON_NAMES[0]);

  const filteredCats = categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense'));

  useEffect(() => {
    if (!isOpen) return;
    if (editingTx) {
      setType(editingTx.type);
      setExpr(String(iqdToDisplayNumber(editingTx.amount, currency, exchangeRate)));
      setCategoryId(editingTx.categoryId);
      setWalletId(editingTx.walletId);
      setToWalletId(editingTx.toWalletId || wallets[1]?.id || wallets[0]?.id || '');
      setDate(editingTx.date.slice(0, 16));
      setNote(editingTx.note);
    } else {
      setType(initialType);
      setExpr('');
      const firstCat = categories.find((c) => c.type === (initialType === 'income' ? 'income' : 'expense'));
      setCategoryId(firstCat?.id || '');
      setWalletId(wallets[0]?.id || 'cash');
      setToWalletId(wallets[1]?.id || wallets[0]?.id || 'bank');
      setDate(nowLocalDateTimeInput());
      setNote('');
    }
    setShowNewCat(false);
  }, [isOpen, editingTx, initialType, categories, wallets, currency, exchangeRate]);

  useEffect(() => {
    if (type !== 'transfer') {
      const valid = filteredCats.some((c) => c.id === categoryId);
      if (!valid && filteredCats[0]) {
        setCategoryId(filteredCats[0].id);
      }
    }
  }, [type, filteredCats, categoryId]);

  if (!isOpen) return null;

  const computedAmount = evaluateMathExpression(expr);

  const pressKey = (k: string) => {
    if (k === 'C') {
      setExpr('');
      return;
    }
    if (k === 'BACK') {
      setExpr((prev) => prev.slice(0, -1));
      return;
    }
    if (k === '=') {
      const val = evaluateMathExpression(expr);
      setExpr(val > 0 ? String(Number(val.toFixed(2))) : '');
      return;
    }
    setExpr((prev) => (prev.length < 18 ? prev + k : prev));
  };

  const handleCreateCategory = () => {
    if (!newCatName.trim()) return;
    const created: Category = {
      id: generateId('cat'),
      name: { ckb: newCatName.trim(), ar: newCatName.trim(), en: newCatName.trim() },
      type: type === 'income' ? 'income' : 'expense',
      icon: newCatIcon,
      color: newCatColor,
      isCustom: true,
    };
    onAddCategory(created);
    setCategoryId(created.id);
    setNewCatName('');
    setShowNewCat(false);
  };

  const handleSubmit = () => {
    if (computedAmount <= 0) return;
    if (type === 'transfer' && walletId === toWalletId) return;

    const tx: Transaction = {
      id: editingTx ? editingTx.id : generateId('tx'),
      type,
      amount: inputToIqd(computedAmount, currency, exchangeRate),
      categoryId: type === 'transfer' ? 'transfer' : categoryId || filteredCats[0]?.id || 'other_exp',
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date,
      note: note.trim(),
    };
    onSave(tx);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4 no-print">
      <div className="bg-white dark:bg-slate-900 w-full sm:max-w-xl max-h-[94vh] rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            {editingTx ? t(lang, 'editTransaction') : t(lang, 'addTransaction')}
          </h2>
          <div className="flex items-center gap-1.5">
            {editingTx && onDelete && (
              <button
                type="button"
                onClick={() => {
                  onDelete(editingTx.id);
                  onClose();
                }}
                className="p-2 rounded-xl text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                title={t(lang, 'delete')}
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-3 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 gap-1">
            {(['expense', 'income', 'transfer'] as TransactionType[]).map((tab) => {
              const active = type === tab;
              const activeStyles =
                tab === 'expense'
                  ? 'bg-rose-500 text-white shadow-sm'
                  : tab === 'income'
                  ? 'bg-emerald-500 text-white shadow-sm'
                  : 'bg-teal-600 text-white shadow-sm';
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setType(tab)}
                  className={`py-2 rounded-xl text-sm font-bold transition ${
                    active ? activeStyles : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t(lang, tab)}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-4 py-3 text-center">
            <div className="text-xs font-medium text-slate-400 mb-0.5">
              {t(lang, 'amount')} ({currency})
            </div>
            <div
              dir="ltr"
              className={`text-3xl font-extrabold tabular-nums tracking-tight ${
                type === 'income'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : type === 'expense'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-teal-600 dark:text-teal-400'
              }`}
            >
              {expr || '0'}
            </div>
            {/[+\-*/]/.test(expr) && (
              <div dir="ltr" className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                = {new Intl.NumberFormat('en-US').format(computedAmount)} {currency}
              </div>
            )}
          </div>

          {type !== 'transfer' ? (
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {t(lang, 'category')}
                </span>
                <button
                  type="button"
                  onClick={() => setShowNewCat((v) => !v)}
                  className="text-xs font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t(lang, 'addCategory')}
                </button>
              </div>

              {showNewCat && (
                <div className="mb-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder={t(lang, 'categoryName')}
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCategory}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-bold flex items-center gap-1"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {COLORS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewCatColor(c)}
                        className={`w-6 h-6 rounded-full transition ${
                          newCatColor === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white scale-110' : ''
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    {AVAILABLE_ICON_NAMES.slice(0, 12).map((ic) => (
                      <button
                        key={ic}
                        type="button"
                        onClick={() => setNewCatIcon(ic)}
                        className={`p-2 rounded-xl border transition shrink-0 ${
                          newCatIcon === ic
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <CategoryIcon name={ic} className="w-4 h-4" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-36 overflow-y-auto pe-1">
                {filteredCats.map((cat) => {
                  const selected = categoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(cat.id)}
                      className={`flex flex-col items-center p-2 rounded-2xl border text-center transition ${
                        selected
                          ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-950/50 shadow-sm'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white mb-1 shadow-sm"
                        style={{ backgroundColor: cat.color }}
                      >
                        <CategoryIcon name={cat.icon} className="w-4 h-4" />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 line-clamp-1">
                        {cat.name[lang] || cat.name.ckb}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">{t(lang, 'fromWallet')}</label>
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name[lang] || w.name.ckb}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hidden sm:flex pt-5 text-teal-600 justify-center">
                <ArrowLeftRight className="w-5 h-5" />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">{t(lang, 'toWallet')}</label>
                <select
                  value={toWalletId}
                  onChange={(e) => setToWalletId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name[lang] || w.name.ckb}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {type !== 'transfer' && (
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name[lang] || w.name.ckb}
                  </option>
                ))}
              </select>
            )}
            <input
              type="datetime-local"
              dir="ltr"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`px-3.5 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-medium ${
                type === 'transfer' ? 'sm:col-span-2' : ''
              }`}
            />
          </div>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={t(lang, 'notePlaceholder')}
            className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          <div className="grid grid-cols-4 gap-1.5 pt-1" dir="ltr">
            {[
              '7', '8', '9', '/',
              '4', '5', '6', '*',
              '1', '2', '3', '-',
              '000', '0', '.', '+',
            ].map((k) => {
              const isOp = ['/', '*', '-', '+'].includes(k);
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => pressKey(k)}
                  className={`h-11 rounded-xl font-bold text-base active:scale-95 transition ${
                    isOp
                      ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                  }`}
                >
                  {k === '/' ? '÷' : k === '*' ? '×' : k}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => pressKey('C')}
              className="h-11 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 font-bold text-sm active:scale-95 transition"
            >
              C
            </button>
            <button
              type="button"
              onClick={() => pressKey('BACK')}
              className="h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => pressKey('=')}
              className="h-11 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-white font-bold text-lg active:scale-95 transition"
            >
              =
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={computedAmount <= 0}
              className="h-11 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white font-bold text-sm shadow-md shadow-teal-600/20 active:scale-95 transition"
            >
              {t(lang, 'save')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
