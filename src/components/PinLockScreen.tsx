import React, { useEffect, useState } from 'react';
import { Lock, Delete, ShieldAlert } from 'lucide-react';
import { Language } from '../types';
import { t } from '../i18n';
import { hashPin } from '../utils';

interface Props {
  correctPinHash?: string;
  legacyPin?: string;
  lang: Language;
  onUnlock: () => void;
}

const MAX_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

export const PinLockScreen: React.FC<Props> = ({
  correctPinHash,
  legacyPin,
  lang,
  onUnlock,
}) => {
  const [entered, setEntered] = useState('');
  const [error, setError] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  const handleDigit = async (digit: string) => {
    if (lockSeconds > 0 || entered.length >= 4) return;
    const next = entered + digit;
    setEntered(next);
    setError(false);

    if (next.length === 4) {
      let valid = false;
      if (correctPinHash) {
        const hashed = await hashPin(next);
        valid = hashed === correctPinHash;
      } else if (legacyPin) {
        valid = next === legacyPin;
      }

      if (valid) {
        setAttempts(0);
        onUnlock();
      } else {
        const nextAttempts = attempts + 1;
        setAttempts(nextAttempts);
        setError(true);
        if (nextAttempts >= MAX_ATTEMPTS) {
          setLockSeconds(LOCKOUT_SECONDS);
          setAttempts(0);
        }
        setTimeout(() => setEntered(''), 400);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 fintech-dark-header text-white flex flex-col items-center justify-center p-6">
      <div className="w-16 h-16 rounded-3xl bg-[#2ee89e] text-[#03261d] flex items-center justify-center shadow-xl shadow-[#2ee89e]/25 mb-5">
        {lockSeconds > 0 ? <ShieldAlert className="w-8 h-8" /> : <Lock className="w-8 h-8" />}
      </div>
      <h1 className="text-xl font-extrabold">{t(lang, 'appName')}</h1>
      <p className="text-sm text-emerald-100/75 mt-1">{t(lang, 'pinHint')}</p>

      <div className="flex items-center gap-4 my-8" dir="ltr">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className={`w-4 h-4 rounded-full transition-all duration-200 ${
              error || lockSeconds > 0
                ? 'bg-rose-400 scale-110'
                : idx < entered.length
                ? 'bg-[#2ee89e] scale-110 shadow-md shadow-[#2ee89e]/40'
                : 'bg-white/20'
            }`}
          />
        ))}
      </div>

      {lockSeconds > 0 ? (
        <p className="text-xs font-bold text-amber-300 -mt-4 mb-4 tabular-nums">
          {t(lang, 'pinLocked')} {lockSeconds} {t(lang, 'seconds')}
        </p>
      ) : (
        error && <p className="text-xs font-bold text-rose-300 -mt-4 mb-4">{t(lang, 'wrongPin')}</p>
      )}

      <div className="grid grid-cols-3 gap-3.5 w-full max-w-[260px]" dir="ltr">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
          <button
            key={n}
            type="button"
            disabled={lockSeconds > 0}
            onClick={() => handleDigit(n)}
            className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/10 text-xl font-extrabold text-white active:scale-95 transition backdrop-blur-md"
          >
            {n}
          </button>
        ))}
        <div />
        <button
          type="button"
          disabled={lockSeconds > 0}
          onClick={() => handleDigit('0')}
          className="h-16 rounded-2xl bg-white/10 hover:bg-white/20 disabled:opacity-40 border border-white/10 text-xl font-extrabold text-white active:scale-95 transition backdrop-blur-md"
        >
          0
        </button>
        <button
          type="button"
          disabled={lockSeconds > 0}
          onClick={() => setEntered((prev) => prev.slice(0, -1))}
          className="h-16 rounded-2xl bg-white/5 hover:bg-white/15 disabled:opacity-40 text-emerald-100 flex items-center justify-center active:scale-95 transition"
        >
          <Delete className="w-6 h-6" />
        </button>
      </div>
    </div>
  );
};
