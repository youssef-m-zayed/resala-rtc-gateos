'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

export function StudioSurface({
  children,
  className = '',
  elevated = false,
}: {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 dark:border-white/[0.08] ${
        elevated
          ? 'bg-slate-50/90 dark:bg-[#111827]/75'
          : 'bg-white dark:bg-[#0B1120] shadow-studio-light dark:shadow-studio-dark'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function MotionStage({
  children,
  className = '',
  stageKey,
}: {
  children: ReactNode;
  className?: string;
  stageKey?: string;
}) {
  return (
    <motion.div
      key={stageKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StudioEmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-slate-200/90 dark:border-white/[0.1] bg-slate-50/50 dark:bg-white/[0.02] ${
        compact ? 'py-7 px-4' : 'py-11 px-6'
      }`}
    >
      <div className="w-10 h-10 rounded-xl border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#111827] flex items-center justify-center text-slate-500 dark:text-slate-400 mb-3 shadow-xs">
        <Icon className="w-4 h-4" />
      </div>
      <div className="text-xs font-extrabold text-slate-900 dark:text-white">{title}</div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-sm leading-relaxed">
        {description}
      </p>
      {action && <div className="mt-3.5">{action}</div>}
    </div>
  );
}

export function StudioSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 animate-pulse" aria-busy="true">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08] p-5 space-y-3"
          >
            <div className="flex justify-between">
              <div className="h-3 w-24 rounded bg-slate-200 dark:bg-white/[0.08]" />
              <div className="h-4 w-4 rounded bg-slate-200 dark:bg-white/[0.08]" />
            </div>
            <div className="h-7 w-16 rounded bg-slate-200 dark:bg-white/[0.1]" />
            <div className="h-2.5 w-32 rounded bg-slate-100 dark:bg-white/[0.05]" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-8 h-72 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08]" />
        <div className="lg:col-span-4 h-72 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08]" />
      </div>
      {Array.from({ length: Math.max(0, rows - 2) }).map((_, idx) => (
        <div
          key={idx}
          className="h-16 rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200/80 dark:border-white/[0.08]"
        />
      ))}
    </div>
  );
}
