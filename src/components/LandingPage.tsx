import React from 'react';
import {
  Wallet,
  ShieldCheck,
  Cloud,
  PieChart,
  HandCoins,
  Printer,
  Smartphone,
  ArrowLeft,
  CheckCircle2,
  Zap,
} from 'lucide-react';
import { Language } from '../types';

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
      color: 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-300',
      title: isEn ? '3-Second Entry' : isAr ? 'تسجيل سريع في ثوانٍ' : 'تۆمارکردن لە ٣ چرکەدا',
      desc: isEn
        ? 'Built-in calculator keypad with instant IQD & USD support.'
        : isAr
        ? 'آلة حاسبة مدمجة مع دعم كامل للدينار العراقي والدولار.'
        : 'ژمێریاری ناوەکی بە دوگمەی خێرای 000 بۆ دینار و دۆلار.',
    },
    {
      icon: HandCoins,
      color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
      title: isEn ? 'Debt Tracking' : isAr ? 'إدارة الديون' : 'بەڕێوەبردنی قەرزەکان',
      desc: isEn
        ? 'Track money owed to you and what you owe with due dates.'
        : isAr
        ? 'تابع المبالغ التي لك أو عليك مع تواريخ الاستحقاق.'
        : 'تۆمارکردنی قەرزی لام و قەرزی سەرم بە ناو و مۆبایل و وادەی گێڕانەوە.',
    },
    {
      icon: PieChart,
      color: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300',
      title: isEn ? 'Visual Analytics' : isAr ? 'تحليلات ورسوم بيانية' : 'شیکاری و چارتی بینراو',
      desc: isEn
        ? 'Interactive donut and 6-month trend charts for clear insights.'
        : isAr
        ? 'مخططات دائرية ومقارنة شهرية واضحة لمصاريفك ودخلك.'
        : 'چارتی دۆنات و بەراوردی ٦ مانگی داهات و خەرجییەکانت.',
    },
    {
      icon: Printer,
      color: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300',
      title: isEn ? 'Printable Reports' : isAr ? 'تقارير قابلة للطباعة' : 'چاپکردنی ڕاپۆرت (PDF)',
      desc: isEn
        ? 'Print clean daily, monthly, and yearly reports anytime.'
        : isAr
        ? 'اطبع تقارير يومية وشهرية وسنوية مرتبة بضغطة زر.'
        : 'پرینتکردنی ڕاپۆرتی ڕۆژانە، مانگانە و ساڵانە بە شێوەی پاک.',
    },
    {
      icon: Cloud,
      color: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
      title: isEn ? 'Cloud & Drive Sync' : isAr ? 'مزامنة Firebase و Drive' : 'هاوکاتکردنی Google Drive',
      desc: isEn
        ? 'Sign in with Gmail and keep your data safely backed up.'
        : isAr
        ? 'سجّل الدخول عبر Gmail واحفظ بياناتك سحابياً بأمان.'
        : 'چوونەژوورەوە بە Gmail و پاشەکەوتکردنی داتا لەسەر هەور و درایڤ.',
    },
    {
      icon: ShieldCheck,
      color: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
      title: isEn ? 'Private & Secure' : isAr ? 'خصوصية وأمان كامل' : 'پارێزراو بە PIN',
      desc: isEn
        ? 'Lock your app with a 4-digit PIN. Your data stays yours.'
        : isAr
        ? 'قفل التطبيق برمز سري من ٤ أرقام لحماية بياناتك.'
        : 'قوفڵی ژمارەی نهێنی ٤ ژمارەیی بۆ پاراستنی زانیارییەکانت.',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200/70 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center shadow-md shadow-teal-600/20">
              <Wallet className="w-5 h-5" />
            </div>
            <span className="font-extrabold text-lg">
              {isEn ? 'My Expense' : isAr ? 'مصاريفي' : 'خەرجییەکانم'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value as Language)}
              className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold border-0 focus:outline-none"
            >
              <option value="ckb">کوردی</option>
              <option value="ar">عربي</option>
              <option value="en">EN</option>
            </select>
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition"
            >
              {isEn ? 'Sign In' : isAr ? 'دخول' : 'چوونەژوورەوە'}
            </button>
          </div>
        </div>
      </header>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-16 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6 text-center lg:text-start">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 text-xs font-bold border border-teal-200/60 dark:border-teal-800/60">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {isEn
                ? 'Free • Works on Mobile & Desktop'
                : isAr
                ? 'مجاني • يعمل على الهاتف والكمبيوتر'
                : 'بێبەرامبەر • بۆ مۆبایل و کۆمپیوتەر'}
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold leading-tight tracking-tight text-slate-900 dark:text-white">
              {isEn
                ? 'Take complete control of your daily expenses & debts'
                : isAr
                ? 'تحكم بالكامل في مصاريفك ودخلك وديونك اليومية'
                : 'کۆنتڕۆڵی تەواوی خەرجی، داهات و قەرزەکانت بکە'}
            </h1>

            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              {isEn
                ? 'A modern personal finance app built for clarity and speed. Log expenses with an integrated calculator, manage budgets, track debts, and print clean daily, monthly, and yearly reports.'
                : isAr
                ? 'تطبيق مالي حديث مصمم للوضوح والسرعة. سجّل مصاريفك مع آلة حاسبة مدمجة، أدر ميزانيتك وديونك، واطبع تقارير يومية وشهرية وسنوية.'
                : 'ئەپێکی مۆدێرن و خێرا بۆ بەڕێوەبردنی دارایی کەسی. لە سفرەوە هەژمارەکەت دروست بکە، خەرجی و قەرزەکان تۆمار بکە و ڕاپۆرتی ڕۆژانە، مانگانە و ساڵانە پرینت بکە.'}
            </p>

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="px-7 py-3.5 rounded-2xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-sm shadow-xl shadow-teal-600/25 flex items-center gap-2 transition active:scale-[0.98]"
              >
                {isEn ? 'Create Free Account' : isAr ? 'ابدأ حسابك المجاني' : 'دەستپێبکە بە خۆڕایی'}
                <ArrowLeft className={`w-4 h-4 ${isEn ? 'rotate-180' : ''}`} />
              </button>

              <button
                type="button"
                onClick={onInstall}
                className="px-6 py-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-300 text-slate-800 dark:text-slate-100 font-bold text-sm flex items-center gap-2 transition shadow-sm"
              >
                <Smartphone className="w-4 h-4 text-teal-600" />
                {isEn ? 'Install App' : isAr ? 'تثبيت التطبيق' : 'دابەزاندن لەسەر مۆبایل'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 shadow-2xl shadow-slate-900/5 space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-600 text-white p-5">
                <div className="text-xs text-teal-100 font-semibold">
                  {isEn ? 'Total Balance' : isAr ? 'إجمالي الرصيد' : 'کۆی باڵانسی گشتی'}
                </div>
                <div dir="ltr" className="text-3xl font-extrabold tabular-nums mt-1 text-start">
                  0 د.ع
                </div>
                <div className="grid grid-cols-2 gap-2.5 mt-4 text-xs">
                  <div className="rounded-xl bg-white/15 p-2.5">
                    <div className="text-emerald-100">{isEn ? 'Income' : isAr ? 'الدخل' : 'داهات'}</div>
                    <div dir="ltr" className="font-bold tabular-nums mt-0.5 text-start">0 د.ع</div>
                  </div>
                  <div className="rounded-xl bg-white/15 p-2.5">
                    <div className="text-rose-100">{isEn ? 'Expense' : isAr ? 'المصروف' : 'خەرجی'}</div>
                    <div dir="ltr" className="font-bold tabular-nums mt-0.5 text-start">0 د.ع</div>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-bold">
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-teal-700 dark:text-teal-300">
                  {isEn ? 'Clean Start' : isAr ? 'بداية نظيفة' : 'دەستپێکی سفر'}
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-emerald-700 dark:text-emerald-300">
                  {isEn ? 'Cloud Sync' : isAr ? 'مزامنة سحابية' : 'خەزنی هەوری'}
                </div>
                <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-violet-700 dark:text-violet-300">
                  {isEn ? 'PDF Print' : isAr ? 'طباعة PDF' : 'پرینتی ڕاپۆرت'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-20">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {features.map((f, i) => {
            const Icon = f.icon;
            return (
              <div
                key={i}
                className="rounded-3xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 p-6 shadow-sm hover:shadow-md transition space-y-3"
              >
                <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${f.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{f.title}</h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-slate-200/70 dark:border-slate-800 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {isEn ? 'My Expense' : isAr ? 'مصاريفي' : 'خەرجییەکانم'} — PWA
      </footer>
    </div>
  );
};
