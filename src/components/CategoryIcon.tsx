import {
  ArrowDownLeft,
  ArrowLeftRight,
  BookOpen,
  Bus,
  CheckCircle2,
  Coffee,
  Receipt,
  ShoppingBag,
  Smartphone,
} from 'lucide-react';
import type { Transaction } from '../types/finance';

interface CategoryIconProps {
  category: Transaction['category'];
  size?: 'sm' | 'md';
}

const CATEGORY_STYLE: Record<
  Transaction['category'],
  { bg: string; text: string; bar: string }
> = {
  'Food & Tea': {
    bg: 'bg-amber-500/12 dark:bg-amber-500/15',
    text: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
  },
  'Travel & Bus': {
    bg: 'bg-blue-500/12 dark:bg-blue-500/15',
    text: 'text-blue-600 dark:text-blue-400',
    bar: 'bg-blue-500',
  },
  'Recharge & Bills': {
    bg: 'bg-indigo-500/12 dark:bg-indigo-500/15',
    text: 'text-indigo-600 dark:text-indigo-400',
    bar: 'bg-indigo-500',
  },
  Study: {
    bg: 'bg-cyan-500/12 dark:bg-cyan-500/15',
    text: 'text-cyan-600 dark:text-cyan-400',
    bar: 'bg-cyan-500',
  },
  'Shopping & Fun': {
    bg: 'bg-rose-500/12 dark:bg-rose-500/15',
    text: 'text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-500',
  },
  Other: {
    bg: 'bg-slate-500/12 dark:bg-slate-500/20',
    text: 'text-slate-600 dark:text-slate-300',
    bar: 'bg-slate-500',
  },
  Income: {
    bg: 'bg-emerald-500/12 dark:bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
  },
  'No Spend': {
    bg: 'bg-emerald-500/12 dark:bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500',
  },
  Transfer: {
    bg: 'bg-violet-500/12 dark:bg-violet-500/15',
    text: 'text-violet-600 dark:text-violet-400',
    bar: 'bg-violet-500',
  },
};

export function getCategoryBarColor(category: Transaction['category']): string {
  return CATEGORY_STYLE[category]?.bar || 'bg-slate-500';
}

export function CategoryIcon({ category, size = 'md' }: CategoryIconProps) {
  const style = CATEGORY_STYLE[category] || CATEGORY_STYLE.Other;
  const containerSize = size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  const renderIcon = () => {
    switch (category) {
      case 'Food & Tea':
        return <Coffee className={iconSize} />;
      case 'Travel & Bus':
        return <Bus className={iconSize} />;
      case 'Recharge & Bills':
        return <Smartphone className={iconSize} />;
      case 'Study':
        return <BookOpen className={iconSize} />;
      case 'Shopping & Fun':
        return <ShoppingBag className={iconSize} />;
      case 'Income':
        return <ArrowDownLeft className={iconSize} />;
      case 'No Spend':
        return <CheckCircle2 className={iconSize} />;
      case 'Transfer':
        return <ArrowLeftRight className={iconSize} />;
      case 'Other':
      default:
        return <Receipt className={iconSize} />;
    }
  };

  return (
    <div
      className={`${containerSize} ${style.bg} ${style.text} flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {renderIcon()}
    </div>
  );
}
