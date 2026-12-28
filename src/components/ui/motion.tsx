"use client";

import type { ReactNode } from "react";
import { motion, MotionConfig } from "motion/react";

const EASE = [0.22, 1, 0.36, 1] as const;

/** Sets shared motion defaults for a dashboard. Respects the operating system's reduced-motion setting. */
export function DashMotion({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.22, ease: EASE }}>
      {children}
    </MotionConfig>
  );
}

/** Fades and lifts a section in when it mounts. Keyed by tab so each switch replays the entrance. */
export function FadeSection({ children }: { children: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      {children}
    </motion.div>
  );
}

/** Wraps a group of cards so they appear one after another. */
export function Stagger({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.05 } } }}
    >
      {children}
    </motion.div>
  );
}

/** A single card inside a Stagger group. Pass `interactive` to add a hover lift and tap press. */
export function StaggerItem({
  children,
  className,
  interactive = false,
}: {
  children: ReactNode;
  className?: string;
  interactive?: boolean;
}) {
  return (
    <motion.div
      className={className}
      variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0 } }}
      whileHover={interactive ? { y: -2 } : undefined}
      whileTap={interactive ? { scale: 0.98 } : undefined}
    >
      {children}
    </motion.div>
  );
}

/** A pulsing placeholder block shown while data loads. */
export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`motion-safe:animate-pulse rounded-lg bg-[#EFEDE8] ${className}`} />;
}

/** Placeholder rows for a list that is still loading. */
export function DashLoading({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-label={label} className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-16 w-full rounded-2xl" />
      ))}
    </div>
  );
}
