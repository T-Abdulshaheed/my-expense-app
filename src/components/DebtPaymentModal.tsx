import React, { useEffect, useState } from 'react';
import { X, HandCoins } from 'lucide-react';
import { Currency, DebtItem, Language, Wallet } from '../types';
import { t } from '../i18n';
import { formatMoney, inputToIqd, iqdToDisplayNumber } from '../utils';

interface Props {
  debt: DebtItem | null;
  wallets: Wallet[];
  currency: Currency;
  exchangeRate: number;
  lang: Language;
  onClose: () => void;
  onConfirm: (debtId: string, payAmountIqd: number, walletId: string | null) => void;
}

export const DebtPaymentModal: React.FC<Props> = ({
  debt,
  wallets,
  currency,
  exchangeRate,
  lang,
  onClose,
  onConfirm,
}) => {
  const [amount, setAmount] = useState('');
  const [logTx, setLogTx] = useState(true);
  const [walletId, setWalletId] = useState(wallets[0]?.id || 'cash');

  useEffect(() => {
    if (!debt) return;
    const rem = Math.max(0, debt.amount - debt.paidAmount);
    setAmount(String(iqdToDisplayNumber(rem, currency, exchangeRate)));
    setWalletId(wallets[0]?.id || 'cash');
    setLogTx(true);
  }, [debt, currency, exchangeRate, wallets]);

  if (!debt) return null;

  const remaining = Math.max(0, debt.amount - debt.paidAmount);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payIqd = inputToIqd(Number(amount) || 0, currency, exchangeRate);
    if (payIqd <= 0) return;
    onConfirm(debt.id, payIqd, logTx ? walletId : null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 animate-fade-in bg-[#031712]/65 backdrop-blur-sm flex items-center justify-center p-4 no-print">
      <div className="bg-white dark:bg-[#072019] w-full max-w-md rounded-[30px] shadow-2xl border animate-sheet-up border-[#d6eee4] dark:border-[#123d31] overflow-hidden">
        <div className="fintech-dark-header text-white flex items-center justify-between px-5 py-4">
          <div className="flex items-center gap-2.5">
            <HandCoins className="w-5 h-5 text-[#2ee89e]" />
            <h3 className="font-extrabold text-base">{t(lang, 'recordPayment')}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="p-3.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] flex items-center justify-between text-xs">
            <div>
              <div className="font-extrabold text-sm">{debt.personName}</div>
              <div className="text-slate-500 dark:text-emerald-200/60 mt-0.5">
                {debt.type === 'owed_to_me' ? t(lang, 'owedToMe') : t(lang, 'iOwe')}
              </div>
            </div>
            <div className="text-end">
              <div className="text-slate-500">{t(lang, 'remaining')}</div>
              <div dir="ltr" className="font-extrabold text-sm text-[#065f46] dark:text-[#2ee89e] tabular-nums">
                {formatMoney(remaining, currency, exchangeRate, lang)}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-500 mb-1.5">
              {t(lang, 'paymentAmount')} ({currency})
            </label>
            <input
              type="number"
              required
              step="any"
              dir="ltr"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full px-4 py-3 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2ee89e]"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={logTx}
              onChange={(e) => setLogTx(e.target.checked)}
              className="w-4 h-4 accent-[#063b2d] rounded"
            />
            <span>{t(lang, 'alsoRecordTx')}</span>
          </label>

          {logTx && (
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5">{t(lang, 'wallet')}</label>
              <select
                value={walletId}
                onChange={(e) => setWalletId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#eef9f4] dark:bg-[#0b2b22] border border-[#d6eee4] dark:border-[#154537] text-sm font-bold"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name[lang] || w.name.ckb}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-full bg-[#eef9f4] dark:bg-[#0b2b22] text-xs font-bold"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-xs font-extrabold shadow-md shadow-[#2ee89e]/20"
            >
              {t(lang, 'save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
