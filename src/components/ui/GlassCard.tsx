import React from 'react';
import { motion } from 'framer-motion';
import { clsx } from 'clsx';
import { SpotlightCard } from './reactbits';

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  onClick?: () => void;
  spotlightColor?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className,
  hover = false,
  onClick,
  spotlightColor = 'rgba(52, 211, 153, 0.08)',
}) => {
  return (
    <motion.div
      className={clsx(
        hover && 'cursor-pointer',
        className
      )}
      whileHover={hover ? { y: -2, scale: 1.008 } : undefined}
      whileTap={hover ? { scale: 0.985 } : undefined}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      onClick={onClick}
    >
      <SpotlightCard
        spotlightColor={spotlightColor}
        className={clsx('glass-card p-5 sm:p-6', className)}
      >
        <div className="relative z-10 w-full h-full flex flex-col">
          {children}
        </div>
      </SpotlightCard>
    </motion.div>
  );
};
