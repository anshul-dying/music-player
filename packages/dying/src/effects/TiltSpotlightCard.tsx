"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "../utils/cn";

export interface TiltSpotlightCardProps extends React.HTMLAttributes<HTMLDivElement> {
  /** Maximum tilt angle in degrees along X and Y axes (default: 8). */
  maxTilt?: number;
  /** Hover scale multiplier (default: 1.015). */
  scaleOnHover?: number;
  /** CSS perspective distance in px (default: 1000). */
  perspective?: number;
  /** Spotlight radial gradient color (default: rgba(255, 255, 255, 0.14)). */
  spotlightColor?: string;
  /** Spotlight radius in px (default: 340). */
  spotlightSize?: number;
  /** Enable/disable 3D tilt (spotlight still tracks cursor if enabled). */
  tiltEnabled?: boolean;
  /** Enable/disable cursor spotlight glare. */
  spotlightEnabled?: boolean;
}

interface TiltState {
  rotateX: number;
  rotateY: number;
  spotX: number;
  spotY: number;
  active: boolean;
}

const INITIAL_STATE: TiltState = {
  rotateX: 0,
  rotateY: 0,
  spotX: 50,
  spotY: 50,
  active: false,
};

/**
 * TiltSpotlightCard: React Bits-inspired interactive 3D perspective card
 * with cursor-tracking spotlight glare and specular edge highlight.
 * Respects OS `prefers-reduced-motion`.
 */
export const TiltSpotlightCard = React.forwardRef<HTMLDivElement, TiltSpotlightCardProps>(
  (
    {
      children,
      className,
      maxTilt = 8,
      scaleOnHover = 1.015,
      perspective = 1000,
      spotlightColor = "rgba(255, 255, 255, 0.14)",
      spotlightSize = 340,
      tiltEnabled = true,
      spotlightEnabled = true,
      style,
      onPointerMove,
      onPointerEnter,
      onPointerLeave,
      ...props
    },
    ref
  ) => {
    const innerRef = useRef<HTMLDivElement | null>(null);
    const [tilt, setTilt] = useState<TiltState>(INITIAL_STATE);
    const [reducedMotion, setReducedMotion] = useState(false);

    useEffect(() => {
      if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
        return;
      }
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      setReducedMotion(query.matches);
      const handleChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      query.addEventListener?.("change", handleChange);
      return () => query.removeEventListener?.("change", handleChange);
    }, []);

    const setRefs = useCallback(
      (node: HTMLDivElement | null) => {
        innerRef.current = node;
        if (typeof ref === "function") {
          ref(node);
        } else if (ref) {
          ref.current = node;
        }
      },
      [ref]
    );

    const handlePointerMove = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        onPointerMove?.(e);
        const el = innerRef.current;
        if (!el) return;

        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;

        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;

        const clampedX = Math.max(0, Math.min(1, px));
        const clampedY = Math.max(0, Math.min(1, py));

        const allowTilt = tiltEnabled && !reducedMotion;
        const rotateY = allowTilt ? (clampedX - 0.5) * (maxTilt * 2) : 0;
        const rotateX = allowTilt ? (0.5 - clampedY) * (maxTilt * 2) : 0;

        setTilt({
          rotateX,
          rotateY,
          spotX: clampedX * 100,
          spotY: clampedY * 100,
          active: true,
        });
      },
      [maxTilt, onPointerMove, reducedMotion, tiltEnabled]
    );

    const handlePointerEnter = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        onPointerEnter?.(e);
        setTilt((prev) => ({ ...prev, active: true }));
      },
      [onPointerEnter]
    );

    const handlePointerLeave = useCallback(
      (e: React.PointerEvent<HTMLDivElement>) => {
        onPointerLeave?.(e);
        setTilt(INITIAL_STATE);
      },
      [onPointerLeave]
    );

    const effectiveScale = tilt.active && tiltEnabled && !reducedMotion ? scaleOnHover : 1;

    return (
      <div
        ref={setRefs}
        onPointerMove={handlePointerMove}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        style={{
          perspective: `${perspective}px`,
          transformStyle: "preserve-3d",
          transform: `perspective(${perspective}px) rotateX(${tilt.rotateX.toFixed(2)}deg) rotateY(${tilt.rotateY.toFixed(2)}deg) scale3d(${effectiveScale}, ${effectiveScale}, ${effectiveScale})`,
          transition: tilt.active
            ? "transform 120ms cubic-bezier(0.22, 1, 0.36, 1)"
            : "transform 480ms cubic-bezier(0.22, 1, 0.36, 1)",
          ...style,
        }}
        className={cn(
          "relative overflow-hidden rounded-3xl border border-border-subtle bg-surface shadow-2xl will-change-transform",
          "before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:z-20 before:h-px before:bg-gradient-to-r before:from-transparent before:via-white/25 before:to-transparent",
          className
        )}
        {...props}
      >
        {children}

        {spotlightEnabled && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
            style={{
              opacity: tilt.active ? 1 : 0,
              background: `radial-gradient(${spotlightSize}px circle at ${tilt.spotX.toFixed(1)}% ${tilt.spotY.toFixed(1)}%, ${spotlightColor}, transparent 75%)`,
            }}
          />
        )}
      </div>
    );
  }
);

TiltSpotlightCard.displayName = "TiltSpotlightCard";
