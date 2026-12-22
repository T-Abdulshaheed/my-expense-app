import React, { useState } from 'react';
import { Currency, Language } from '../types';
import { formatMoney } from '../utils';

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
}

interface Props {
  slices: DonutSlice[];
  total: number;
  currency: Currency;
  exchangeRate: number;
  lang: Language;
  centerLabel: string;
}

export const DonutChart: React.FC<Props> = ({
  slices,
  total,
  currency,
  exchangeRate,
  lang,
  centerLabel,
}) => {
  const [activeId, setActiveId] = useState<string | null>(null);
  const size = 224;
  const strokeWidth = 30;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const activeSlice = slices.find((s) => s.id === activeId);
  let cumulativePercent = 0;

  return (
    <div className="relative flex items-center justify-center">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="transparent"
          stroke="currentColor"
          className="text-[#dff4eb] dark:text-[#0e2f26]"
          strokeWidth={strokeWidth}
        />
        {total > 0 &&
          slices.map((slice) => {
            const percent = slice.value / total;
            const dashLength = percent * circumference;
            const dashOffset = -cumulativePercent * circumference;
            cumulativePercent += percent;
            const isHovered = activeId === slice.id;

            return (
              <circle
                key={slice.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={slice.color}
                strokeWidth={isHovered ? strokeWidth + 5 : strokeWidth}
                strokeDasharray={`${Math.max(dashLength - 2, 0)} ${circumference}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setActiveId(slice.id)}
                onMouseLeave={() => setActiveId(null)}
                onClick={() => setActiveId(activeId === slice.id ? null : slice.id)}
              />
            );
          })}
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-6 pointer-events-none">
        <span className="text-xs font-bold text-slate-500 dark:text-emerald-200/70 truncate max-w-[130px]">
          {activeSlice ? activeSlice.label : centerLabel}
        </span>
        <span dir="ltr" className="text-base font-extrabold text-[#052920] dark:text-white tabular-nums mt-0.5">
          {formatMoney(activeSlice ? activeSlice.value : total, currency, exchangeRate, lang)}
        </span>
        {activeSlice && total > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-[#042a20] text-[#2ee89e] text-[10px] font-extrabold tabular-nums mt-1">
            {Math.round((activeSlice.value / total) * 100)}%
          </span>
        )}
      </div>
    </div>
  );
};
