import React from 'react';
import {
  ShieldCheck,
  Cloud,
  PieChart,
  HandCoins,
  Printer,
  Smartphone,
  ArrowLeft,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Zap,
  Wallet,
  Calendar,
} from 'lucide-react';
import { Language } from '../types';
import { BrandLogo } from './BrandLogo';

interface Props {
  lang: Language;
  onGetStarted: () => void;
  onSignIn: () => void;
  onInstall: () => void;
  onChangeLang: (lang: Language) => void;
}

export const LandingPage: React.FC<Props> = ({
  lang,
  onGetStarted,
  onSignIn,
  onInstall,
  onChangeLang,
}) => {
  const isEn = lang === 'en';
  const isAr = lang === 'ar';

  const features = [
    {
      icon: Zap,
      title: isEn ? '3-Second Entry' : isAr ? 'تسجيل سريع في ثوانٍ' : 'تۆمارکردن لە ٣ چرکەدا',
      desc: isEn
        ? 'Built-in calculator keypad with instant IQD & USD conversion.'
        : isAr
        ? 'آلة حاسبة مدمجة مع دعم كامل للدينار العراقي والدولار.'
        : 'ژمێریاری ناوەکی بە دوگمەی خێرای 000 بۆ دینار و دۆلار.',
    },
    {
      icon: HandCoins,
      title: isEn ? 'Debt Tracking' : isAr ? 'إدارة الديون' : 'بەڕێوەبردنی قەرزەکان',
      desc: isEn
        ? 'Track money owed to you and what you owe with progress indicators.'
        : isAr
        ? 'تابع المبالغ التي لك أو عليك مع شريط التقدم وتواريخ الاستحقاق.'
        : 'تۆمارکردنی قەرزی لام و قەرزی سەرم بە ناو و مۆبایل و هێڵی پێشکەوتن.',
    },
    {
      icon: PieChart,
      title: isEn ? 'Visual Analytics' : isAr ? 'تحليلات ورسوم بيانية' : 'شیکاری و چارتی بینراو',
      desc: isEn
        ? 'Interactive donut and 6-month trend charts for clear insights.'
        : isAr
        ? 'مخططات دائرية ومقارنة شهرية واضحة لمصاريفك ودخلك.'
        : 'چارتی دۆنات و بەراوردی ٦ مانگی داهات و خەرجییەکانت.',
    },
    {
      icon: Printer,
      title: isEn ? 'Printable Reports' : isAr ? 'تقارير قابلة للطباعة' : 'چاپکردنی ڕاپۆرت (PDF)',
      desc: isEn
        ? 'Print clean daily, monthly, and yearly statements in one tap.'
        : isAr
        ? 'اطبع تقارير يومية وشهرية وسنوية مرتبة بضغطة زر.'
        : 'پرینتکردنی ڕاپۆرتی ڕۆژانە، مانگانە و ساڵانە بە شێوەیەکی پاک.',
    },
    {
      icon: Cloud,
      title: isEn ? 'Cloud & Drive Sync' : isAr ? 'مزامنة Firebase و Drive' : 'هاوکاتکردنی Google Drive',
      desc: isEn
        ? 'Sign in with Gmail and keep your data safely synced across devices.'
        : isAr
        ? 'سجّل الدخول عبر Gmail واحفظ بياناتك سحابياً بأمان.'
        : 'چوونەژوورەوە بە Gmail و پاشەکەوتکردنی داتا لەسەر هەور و درایڤ.',
    },
    {
      icon: ShieldCheck,
      title: isEn ? 'Private & Secure' : isAr ? 'خصوصية وأمان كامل' : 'پارێزراو بە PIN',
      desc: isEn
        ? 'Lock your app with a 4-digit PIN. Start clean from zero balance.'
        : isAr
        ? 'قفل التطبيق برمز سري من ٤ أرقام مع بداية نظيفة من الصفر.'
        : 'قوفڵی ژمارەی نهێنی ٤ ژمارەیی و دەستپێکی پاک لە سفرەوە.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#eef9f4] dark:bg-[#03120e] text-[#052920] dark:text-emerald-50">
      {/* Deep Forest Emerald Hero Header */}
      <div className="fintech-dark-header text-white pb-16 sm:pb-24 rounded-b-[40px] shadow-2xl shadow-[#03221a]/25">
        <header className="max-w-6xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="md" />
            <div>
              <span className="font-extrabold text-lg tracking-tight block leading-none">
                {isEn ? 'My Expense' : isAr ? 'مصاريفي' : 'خەرجییەکانم'}
              </span>
              <span className="text-[11px] text-emerald-200/75 font-medium">
                {isEn ? 'Smart Finance' : isAr ? 'إدارة مالية ذكية' : 'دارایی کەسی مۆدێرن'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              className="px-3 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white focus:outline-none backdrop-blur-md"
            >
              <option value="ckb" className="text-slate-900">کوردی</option>
              <option value="ar" className="text-slate-900">عربي</option>
              <option value="en" className="text-slate-900">EN</option>
            </select>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] text-xs font-extrabold shadow-lg shadow-[#2ee89e]/20 transition"
            >
              {isEn ? 'Sign In' : isAr ? 'دخول' : 'چوونەژوورەوە'}
            </button>
          </div>
        </header>

        {/* Hero Content */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7 space-y-6 text-center lg:text-start">
              <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 text-[#a7f3d0] text-xs font-bold border border-white/15 backdrop-blur-md">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2ee89e]" />
                {isEn
                  ? 'Installable PWA • Mobile & Desktop'
                  : isAr
                  ? 'قابل للتثبيت كـتطبيق • للهاتف والكمبيوتر'
                  : 'ئامادە بۆ ئینستۆڵ • مۆبایل و کۆمپیوتەر'}
              </span>

              <h1 className="text-3xl sm:text-5xl font-extrabold leading-[1.2] tracking-tight text-white">
                {isEn
                  ? 'Modern control over your daily expenses & debts'
                  : isAr
                  ? 'تحكم عصري كامل في مصاريفك ودخلك وديونك'
                  : 'بە شێوازێکی مۆدێرن کۆنتڕۆڵی خەرجی و قەرزەکانت بکە'}
              </h1>

              <p className="text-sm sm:text-base text-emerald-100/80 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
                {isEn
                  ? 'Designed for clarity and speed. Start with a clean zero balance, log transactions with an in-app calculator, monitor budgets & debts, and print clean PDF reports.'
                  : isAr
                  ? 'مصمم للوضوح والسرعة. ابدأ برصيد نظيف من الصفر، سجّل معاملاتك بآلة حاسبة مدمجة، راقب ميزانيتك وديونك، واطبع تقارير PDF مرتبة.'
                  : 'دیزاینێکی سەردەمیانە و خێرا بۆ بەڕێوەبردنی دارایی کەسی. لە سفرەوە دەست پێبکە، خەرجی و قەرزەکان بە وردی تۆمار بکە، و ڕاپۆرتی ڕۆژانە و مانگانە و ساڵانە پرینت بکە.'}
              </p>

              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
                <button
                  type="button"
                  onClick={onGetStarted}
                  className="px-7 py-3.5 rounded-full bg-[#2ee89e] hover:bg-[#22d68d] text-[#03261d] font-extrabold text-sm shadow-xl shadow-[#2ee89e]/25 flex items-center gap-2 transition active:scale-[0.98]"
                >
                  {isEn ? 'Create Free Account' : isAr ? 'ابدأ حسابك المجاني' : 'دەستپێبکە بە خۆڕایی'}
                  <ArrowLeft className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
                </button>

                <button
                  type="button"
                  onClick={onInstall}
                  className="px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm flex items-center gap-2 transition backdrop-blur-md"
                >
                  <Smartphone className="w-4 h-4 text-[#2ee89e]" />
                  {isEn ? 'Install App' : isAr ? 'تثبيت التطبيق' : 'دابەزاندن وەک ئەپ'}
                </button>
              </div>
            </div>

            {/* Interactive Phone Preview Mockup echoing the attached design */}
            <div className="lg:col-span-5 flex justify-center">
              <div className="w-full max-w-[340px] rounded-[34px] bg-[#eef9f4] text-[#052920] shadow-2xl overflow-hidden border-[5px] border-white/15">
                {/* Mini Dark Emerald Top */}
                <div className="fintech-dark-header text-white p-5 pb-7">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <BrandLogo size="sm" />
                      <div>
                        <div className="text-[10px] text-emerald-200/70">
                          {isEn ? 'Welcome back!' : isAr ? 'أهلاً بك!' : 'بەخێربێیت!'}
                        </div>
                        <div className="text-xs font-bold">
                          {isEn ? 'My Expense' : isAr ? 'مصاريفي' : 'خەرجییەکانم'}
                        </div>
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-white/10 text-[10px] font-bold">
                      IQD ▾
                    </span>
                  </div>
                  <div className="text-[11px] text-emerald-200/80">
                    {isEn ? 'Total Balance' : isAr ? 'إجمالي الرصيد' : 'کۆی باڵانسی گشتی'}
                  </div>
                  <div dir="ltr" className="text-3xl font-extrabold tabular-nums mt-0.5 text-start">
                    0<span className="text-emerald-200/60 text-xl">.00</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-4">
                    <div className="py-2 px-3 rounded-2xl bg-white/10 border border-white/10 text-xs font-bold flex items-center justify-center gap-1.5">
                      <ArrowDownLeft className="w-3.5 h-3.5 text-[#2ee89e]" />
                      {isEn ? 'Income' : isAr ? 'دخل' : 'داهات'}
                    </div>
                    <div className="py-2 px-3 rounded-2xl bg-[#d1fae5] text-[#053326] text-xs font-extrabold flex items-center justify-center gap-1.5">
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      {isEn ? 'Transfer' : isAr ? 'تحويل' : 'گواستنەوە'}
                    </div>
                  </div>
                </div>

                {/* Curved Mint Sheet */}
                <div className="-mt-4 rounded-t-[26px] bg-[#eef9f4] p-4 space-y-3.5">
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[
                      { icon: Wallet, l: isEn ? 'Wallets' : isAr ? 'محافظ' : 'جوزدان' },
                      { icon: HandCoins, l: isEn ? 'Debts' : isAr ? 'ديون' : 'قەرز' },
                      { icon: PieChart, l: isEn ? 'Charts' : isAr ? 'شيكاري' : 'شیکاری' },
                      { icon: Calendar, l: isEn ? 'Report' : isAr ? 'تقرير' : 'ڕاپۆرت' },
                    ].map((tile, idx) => {
                      const Ico = tile.icon;
                      return (
                        <div key={idx} className="rounded-2xl bg-[#dff4eb] p-2.5 flex flex-col items-center gap-1">
                          <Ico className="w-4 h-4 text-[#063b2d]" />
                          <span className="text-[10px] font-bold text-[#063b2d]">{tile.l}</span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Signature Progress Card */}
                  <div className="rounded-2xl bg-white p-3.5 shadow-sm space-y-2">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>{isEn ? 'Monthly Budget' : isAr ? 'الميزانية الشهرية' : 'بودجەی مانگانە'}</span>
                      <span className="px-2 py-0.5 rounded-full bg-[#042a20] text-white text-[10px] tabular-nums">
                        68%
                      </span>
                    </div>
                    <div className="h-3.5 rounded-full fintech-hatched-track overflow-hidden p-0.5">
                      <div className="h-full w-[68%] rounded-full fintech-lime-bar" />
                    </div>
                  </div>

                  {/* Mini Floating Pill Nav */}
                  <div className="rounded-full bg-[#053327] px-4 py-2 flex items-center justify-between text-emerald-100/70">
                    <span className="w-7 h-7 rounded-full bg-white text-[#053327] flex items-center justify-center">
                      <Wallet className="w-3.5 h-3.5" />
                    </span>
                    <PieChart className="w-4 h-4" />
                    <span className="w-7 h-7 rounded-full bg-[#2ee89e] text-[#03261d] flex items-center justify-center font-extrabold text-sm">
                      +
                    </span>
                    <HandCoins className="w-4 h-4" />
                    <Printer className="w-4 h-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Features Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={i}
                className="rounded-[26px] bg-white dark:bg-[#072019] border border-[#d6eee4] dark:border-[#123d31] p-6 shadow-sm hover:shadow-md hover:border-[#2ee89e]/60 transition space-y-3"
              >
                <div className="w-12 h-12 rounded-2xl bg-[#dff4eb] dark:bg-[#0d382c] text-[#063b2d] dark:text-[#2ee89e] flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-base text-[#052920] dark:text-white">{f.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-emerald-100/70 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-[#d6eee4] dark:border-[#103329] py-6 text-center text-xs text-slate-500 dark:text-emerald-200/50">
        © {new Date().getFullYear()} {isEn ? 'My Expense' : isAr ? 'مصاريفي' : 'خەرجییەکانم'} — Emerald Mint Edition
      </footer>
    </div>
  );
};
