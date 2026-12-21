import React from 'react';
import {
  Utensils,
  ShoppingCart,
  Car,
  Zap,
  Home,
  HeartPulse,
  ShoppingBag,
  GraduationCap,
  MoreHorizontal,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Coins,
  Coffee,
  Plane,
  Smartphone,
  Dumbbell,
  BookOpen,
  Wallet,
  CreditCard,
  Landmark,
  PiggyBank,
  ArrowLeftRight,
} from 'lucide-react';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Utensils,
  ShoppingCart,
  Car,
  Zap,
  Home,
  HeartPulse,
  ShoppingBag,
  GraduationCap,
  MoreHorizontal,
  Briefcase,
  Laptop,
  TrendingUp,
  Gift,
  Coins,
  Coffee,
  Plane,
  Smartphone,
  Dumbbell,
  BookOpen,
  Wallet,
  CreditCard,
  Landmark,
  PiggyBank,
  ArrowLeftRight,
};

export const AVAILABLE_ICON_NAMES = [
  'Utensils',
  'ShoppingCart',
  'Car',
  'Zap',
  'Home',
  'HeartPulse',
  'ShoppingBag',
  'GraduationCap',
  'Coffee',
  'Plane',
  'Smartphone',
  'Dumbbell',
  'BookOpen',
  'Briefcase',
  'Laptop',
  'TrendingUp',
  'Gift',
  'Coins',
];

interface Props {
  name: string;
  className?: string;
}

export const CategoryIcon: React.FC<Props> = ({ name, className = 'w-5 h-5' }) => {
  const IconComp = ICON_MAP[name] || MoreHorizontal;
  return <IconComp className={className} />;
};
