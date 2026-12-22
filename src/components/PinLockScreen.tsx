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
    <div className="fixed inset-0 z-50 fintech-dark-header text-white flex flex-col items-center justify-center p-6">
      <div className="w-16 h-16 rounded-3xl bg-[#2ee89e] text-[#03261d] flex items-center justify-center shadow-xl shadow-[#2ee89e]/25 mb-5">
        <Lock className="w-8 h-8" />
      </div>
      <h1 className="text-xl font-extrabold">{t(lang, 'appName')}</h1>
      <p className="text-sm text-emerald-100/75 mt-1">{t(lang, 'pinHint')}</p>

      <div className="flex items-center gap-4 my-8" dir="ltr">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-full transition-all duration-200 ${
              error
                ? 'bg-rose-400 scale-110'
                : idx < entered.length
                ? 'bg-[#2ee89e] scale-110 shadow-md shadow-[#2ee89e]/40'
                : 'bg-white/20'
            }`}
          />
        ))}
      </div>

      {error && <p className="text-xs font-bold text-rose-300 -mt-4 mb-4">{t(lang, 'wrongPin')}</p>}

      <div className="grid grid-cols-3 gap-3.5 w-full max-w-[260px]" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => handleDigit(n)}
            className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-xl font-extrabold text-white active:scale-95 transition backdrop-blur-md"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/10 text-xl font-extrabold text-white active:scale-95 transition backdrop-blur-md"
        >
          0
        </button>
        <button
          type="button"
          onClick={() => setEntered((prev) => prev.slice(0, -1))}
          className="h-16 rounded-2xl bg-white/5 hover:bg-white/15 text-emerald-100 flex items-center justify-center active:scale-95 transition"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
