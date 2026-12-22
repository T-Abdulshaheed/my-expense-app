import React from 'react';
import { Currency, Language } from '../types';
import { formatMoney } from '../utils';
import { t } from '../i18n';

export interface MonthlyBarPoint {
  label: string;
  income: number;
  expense: number;
}

interface Props {
  data: MonthlyBarPoint[];
  currency: Currency;
  exchangeRate: number;
  lang: Language;
}

export const BarChart: React.FC<Props> = ({ data, currency, exchangeRate, lang }) => {
  const maxVal = Math.max(1, ...data.flatMap((d) => [d.income, d.expense]));

  return (
    <div className="w-full">
      <div className="flex items-center justify-end gap-4 mb-4 text-xs font-bold">
        <span className="flex items-center gap-1.5 text-[#052920] dark:text-emerald-100/80">
          <span className="w-2.5 h-2.5 rounded-full bg-[#2ee89e] inline-block" />
          {t(lang, 'income')}
        </span>
        <span className="flex items-center gap-1.5 text-[#052920] dark:text-emerald-100/80">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
          {t(lang, 'expense')}
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 pt-2 border-b border-[#d6eee4] dark:border-[#123d31]">
        {data.map((point) => {
          const incH = Math.max(point.income > 0 ? 6 : 2, Math.round((point.income / maxVal) * 100));
          const expH = Math.max(point.expense > 0 ? 6 : 2, Math.round((point.expense / maxVal) * 100));
          return (
            <div key={point.label} className="flex flex-col items-center h-full justify-end group">
              <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-full">
                <div
                  title={`${t(lang, 'income')}: ${formatMoney(point.income, currency, exchangeRate, lang)}`}
                  className="w-3 sm:w-4 rounded-t-lg fintech-lime-bar hover:opacity-90 transition-all duration-300"
                  style={{ height: `${incH}%` }}
                />
                <div
                  title={`${t(lang, 'expense')}: ${formatMoney(point.expense, currency, exchangeRate, lang)}`}
                  className="w-3 sm:w-4 rounded-t-lg bg-rose-500/90 hover:bg-rose-500 transition-all duration-300"
                  style={{ height: `${expH}%` }}
                />
              </div>
              <span className="text-[11px] font-bold text-slate-500 dark:text-emerald-200/60 mt-2 truncate tabular-nums">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
