"use client"

import { cn } from "@/lib/utils"
import { motion } from 'framer-motion'

/**
 * SkeletonGrid - Loading state grid for sunscreen lists
 * 
 * Shows animated skeleton placeholders while sunscreen data is loading.
 * Uses Framer Motion for staggered entrance/hover effects.
 * 
 * Props:
 * - cols: Number of columns (responsive: 1 on mobile, 2 on sm, 3 on lg)
 * - count: Number of skeleton items to show
 * - className: Additional Tailwind classes
 */
export function SkeletonGrid({
  cols = 2,
  count = 6,
  className,
}: {
  cols?: number
  count?: number
  className?: string
}) {
  const responsiveClasses = cols === 1
    ? 'grid-cols-1'
    : cols === 2
      ? 'grid-cols-2'
      : 'grid-cols-3'

  return (
    <motion.div
      className={cn(
        `grid ${responsiveClasses} gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 bg-cream py-4`,
        className,
      )}
      whileHover={{ y: -2 }}
      whileTap={{ y: 2 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      {Array.from({ length: count }).map((_, i) => (
        <motion.div
          key={i}
          className="rounded-2xl bg-paper p-4 mb-3 shadow-sm"
          whileHover={{ opacity: 0.8 }}
          whileTap={{ opacity: 0.5 }}
          transition={{ duration: 0.2 }}
        >
          {/* CSS-based skeleton pattern using gradients */}
          <div className="h-8 w-full rounded-md bg-surface/30 animate-pulse" />
          <div className="h-6 w-3/4 rounded-bxl bg-surface/30 animate-pulse mb-2" />
          <div className="h-4 w-full rounded-bxl bg-surface/30 animate-pulse mb-1" />
          <div className="h-4 w-3/4 rounded-bxl bg-surface/30 animate-pulse mb-1" />
        </motion.div>
      ))}
    </motion.div>
  )
}

/**
 * SkeletonRow - Single skeleton row for product cards
 * 
 * Shows a skeleton version of a product card during loading.
 * Uses CSS gradients for the skeleton pattern.
 */
export function SkeletonRow({
  className,
}: {
  className?: string
}) {
  return (
    <motion.div
      className={cn(
        `rounded-2xl bg-paper p-4 mb-3 shadow-sm transition-all`,
        className,
      )}
      whileHover={{ y: -2 }}
      whileTap={{ y: 2 }}
      transition={{ duration: 0.2 }}
    >
      {/* CSS-based skeleton pattern */}
      <div className="h-8 w-full rounded-md bg-surface/30 animate-pulse" />
      <div className="mt-3">
        <div className="h-6 w-4/5 rounded-bxl bg-surface/30 animate-pulse mb-2" />
        <div className="h-4 w-2/3 rounded-bxl bg-surface/30 animate-pulse mb-1" />
        <div className="h-4 w-1/2 rounded-bxl bg-surface/30 animate-pulse mb-1" />
      </div>
    </motion.div>
  )
}