'use client';

import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { FullPlayerView, type FullPlayerViewProps } from '@mp/dying';

export interface FullPlayerOverlayProps extends FullPlayerViewProps {
  open: boolean;
}

export function FullPlayerOverlay({ open, ...viewProps }: FullPlayerOverlayProps) {
  const prefersReduced = useReducedMotion();

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="full-player-overlay"
          initial={prefersReduced ? false : { opacity: 0, y: 28 }}
          animate={{ opacity: 1, y: 0 }}
          exit={prefersReduced ? undefined : { opacity: 0, y: 20 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="h-full w-full pb-24 will-change-transform"
        >
          <FullPlayerView {...viewProps} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
