import React, { useState } from 'react';
import { Lock, Delete } from 'lucide-react';
import { Language } from '../types';
import { t } from '../i18n';

interface Props {
  correctPin: string;
  lang: Language;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<Props> = ({ correctPin, lang, onUnlock }) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);

  const handleDigit = (digit: string) => {
    if (entered.length >= 4) return;
    const next = entered + digit;
    setEntered(next);
    setError(false);

    if (next.length === 4) {
      if (next === correctPin) {
        onUnlock();
      } else {
        setError(true);
        setTimeout(() => setEntered(''), 400);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#F7F8FA] dark:bg-slate-950 flex flex-col items-center justify-center p-6">
      <div className="w-16 h-16 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-lg shadow-teal-600/25 mb-5">
        <Lock className="w-8 h-8" />
      </div>
      <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t(lang, 'appName')}</h1>
      <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{t(lang, 'pinHint')}</p>

      <div className="flex items-center gap-4 my-8" dir="ltr">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-full transition-all duration-200 ${
              error
                ? 'bg-rose-500 scale-110'
                : idx < entered.length
                ? 'bg-teal-600 scale-110'
                : 'bg-slate-300 dark:bg-slate-700'
            }`}
          />
        ))}
      </div>

      {error && <p className="text-xs font-medium text-rose-500 -mt-4 mb-4">{t(lang, 'wrongPin')}</p>}

      <div className="grid grid-cols-3 gap-4 w-full max-w-[260px]" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleDigit(n)}
            className="h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xl font-bold text-slate-800 dark:text-slate-100 hover:bg-teal-50 dark:hover:bg-slate-800 active:scale-95 transition"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-16 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xl font-bold text-slate-800 dark:text-slate-100 hover:bg-teal-50 dark:hover:bg-slate-800 active:scale-95 transition"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => setEntered((prev) => prev.slice(0, -1))}
          className="h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center active:scale-95 transition"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
