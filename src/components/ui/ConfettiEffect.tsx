'use client';

import React, { useEffect, useRef, useSyncExternalStore } from 'react';

export interface ConfettiEffectProps {
  active: boolean;
  onComplete?: () => void;
  duration?: number;
}

interface ConfettiParticleSpec {
  id: number;
  tx: number;
  ty: number;
  rot: number;
  color: string;
  width: number;
  height: number;
  delayMs: number;
}

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#e11d48', '#0284c7', '#8b5cf6'];

// Deterministic precomputed polar burst — pure render, zero Math.random() in render, zero setState in effect
const CONFETTI_PARTICLES: ConfettiParticleSpec[] = Array.from({ length: 42 }, (_, i) => {
  const goldenAngle = i * 2.399963229728653;
  const radius = 85 + ((i * 37) % 145);
  const tx = Math.round(Math.cos(goldenAngle) * radius);
  const ty = Math.round(Math.sin(goldenAngle) * radius - 55);
  const rot = (i % 2 === 0 ? 1 : -1) * (180 + ((i * 53) % 360));
  const width = 6 + (i % 5);
  const height = Math.round(width * 0.65);

  return {
    id: i,
    tx,
    ty,
    rot,
    color: COLORS[i % COLORS.length],
    width,
    height,
    delayMs: (i % 6) * 28,
  };
});

function subscribeReducedMotion(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {};
  }
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', callback);
  return () => mq.removeEventListener('change', callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

export const ConfettiEffect: React.FC<ConfettiEffectProps> = ({
  active,
  onComplete,
  duration = 1900,
}) => {
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const prefersReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  useEffect(() => {
    if (!active) return;

    const effectiveDuration = prefersReducedMotion ? 50 : duration;
    const timer = window.setTimeout(() => {
      onCompleteRef.current?.();
    }, effectiveDuration);

    return () => {
      window.clearTimeout(timer);
    };
  }, [active, duration, prefersReducedMotion]);

  if (!active || prefersReducedMotion) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 2500,
        overflow: 'hidden',
      }}
    >
      {CONFETTI_PARTICLES.map((p) => (
        <div
          key={p.id}
          className="confetti-particle"
          style={
            {
              width: `${p.width}px`,
              height: `${p.height}px`,
              backgroundColor: p.color,
              animationDelay: `${p.delayMs}ms`,
              '--tx': `${p.tx}px`,
              '--ty': `${p.ty}px`,
              '--rot': `${p.rot}deg`,
              '--confetti-duration': `${Math.max(600, duration - p.delayMs)}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};

export default ConfettiEffect;
