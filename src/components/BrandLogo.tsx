import React from 'react';

interface Props {
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<Props> = ({ size = 'md' }) => {
  const dim = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-12 h-12' : 'w-10 h-10';
  return (
    <div className={`${dim} rounded-2xl bg-[#0b5642]/80 border border-[#2ee89e]/30 flex items-center justify-center shrink-0 shadow-inner`}>
      <svg viewBox="0 0 36 36" className="w-6 h-6" fill="none">
        <path
          d="M11 8h14a2.5 2.5 0 0 1 0 5H15v4.5h10a2.5 2.5 0 0 1 2.5 2.5v5.5A2.5 2.5 0 0 1 25 28H11a2.5 2.5 0 0 1 0-5h10v-3.5H11A2.5 2.5 0 0 1 8.5 17v-6.5A2.5 2.5 0 0 1 11 8Z"
          fill="#2ee89e"
        />
      </svg>
    </div>
  );
};
