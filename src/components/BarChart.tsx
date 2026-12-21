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
      <div className="flex items-center justify-end gap-4 mb-4 text-xs font-medium">
        <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          {t(lang, 'income')}
        </span>
        <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
          {t(lang, 'expense')}
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 pt-2 border-b border-slate-100 dark:border-slate-800">
        {data.map((point) => {
          const incH = Math.max(point.income > 0 ? 6 : 2, Math.round((point.income / maxVal) * 100));
          const expH = Math.max(point.expense > 0 ? 6 : 2, Math.round((point.expense / maxVal) * 100));
          return (
            <div key={point.label} className="flex flex-col items-center h-full justify-end group">
              <div className="w-full flex items-end justify-center gap-1 sm:gap-1.5 h-full">
                <div
                  title={`${t(lang, 'income')}: ${formatMoney(point.income, currency, exchangeRate, lang)}`}
                  className="w-3 sm:w-4 rounded-t-md bg-emerald-500/90 hover:bg-emerald-500 transition-all duration-300"
                  style={{ height: `${incH}%` }}
                />
                <div
                  title={`${t(lang, 'expense')}: ${formatMoney(point.expense, currency, exchangeRate, lang)}`}
                  className="w-3 sm:w-4 rounded-t-md bg-rose-500/90 hover:bg-rose-500 transition-all duration-300"
                  style={{ height: `${expH}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-2 truncate">
                {point.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
