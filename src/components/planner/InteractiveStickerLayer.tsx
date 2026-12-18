'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RotateCw, X } from 'lucide-react';
import {
  getDefaultStickerSlot,
  PLACED_STICKER_BOUNDS,
  PlacedSticker,
  PlannerJournalState,
} from '../../types/planner';
import { SoundSynthesizer } from '../../services/sound/SoundSynthesizer';
import { MOCHI_STICKER_META, MochiSticker } from './MochiStickers';

export const INTERACTIVE_STICKER_LIMITS = {
  MIN_X: PLACED_STICKER_BOUNDS.MIN_X,
  MAX_X: PLACED_STICKER_BOUNDS.MAX_X,
  MIN_Y: PLACED_STICKER_BOUNDS.MIN_Y,
  MAX_Y: PLACED_STICKER_BOUNDS.MAX_Y,
  MIN_SCALE: PLACED_STICKER_BOUNDS.MIN_SCALE,
  MAX_SCALE: PLACED_STICKER_BOUNDS.MAX_SCALE,
  MIN_ROTATION: PLACED_STICKER_BOUNDS.MIN_ROTATION,
  MAX_ROTATION: PLACED_STICKER_BOUNDS.MAX_ROTATION,
  ROTATION_SNAP_THRESHOLD_DEG: 4,
} as const;

export interface StickerCanvasBounds {
  minX?: number;
  maxX?: number;
  minY?: number;
  maxY?: number;
  minScale?: number;
  maxScale?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function normalizeRotationDeg(deg: number): number {
  let normalized = ((((deg + 180) % 360) + 360) % 360) - 180;
  if (normalized === -180 && deg > 0) {
    normalized = 180;
  }
  if (Math.abs(normalized) <= INTERACTIVE_STICKER_LIMITS.ROTATION_SNAP_THRESHOLD_DEG) {
    return 0;
  }
  return clamp(
    Math.round(normalized),
    INTERACTIVE_STICKER_LIMITS.MIN_ROTATION,
    INTERACTIVE_STICKER_LIMITS.MAX_ROTATION
  );
}

/**
 * Resolves free-form placed stickers for a date, falling back cleanly
 * to legacy `dayStickers` when `placedStickers` has no entries for that date.
 */
export function getPlacedStickersForDate(
  journal: PlannerJournalState,
  date: string
): PlacedSticker[] {
  const placed = journal.placedStickers[date];
  if (placed && placed.length > 0) {
    return placed;
  }
  const legacy = journal.dayStickers[date];
  if (!legacy || legacy.length === 0) {
    return [];
  }
  return legacy.map((stickerId, idx) => {
    const slot = getDefaultStickerSlot(idx);
    return {
      instanceId: `legacy-${date}-${idx}-${stickerId}`,
      stickerId,
      x: slot.x,
      y: slot.y,
      scale: slot.scale,
      rotation: slot.rotation,
    };
  });
}

interface DraftTransform {
  instanceId: string;
  mode: 'move' | 'resize' | 'rotate';
  x: number;
  y: number;
  scale: number;
  rotation: number;
}

interface DragSession {
  mode: 'move' | 'resize' | 'rotate';
  pointerId: number;
  instanceId: string;
  layerRect: DOMRect;
  startX: number;
  startY: number;
  startScale: number;
  startRotation: number;
  offsetPxX: number;
  offsetPxY: number;
  centerClientX: number;
  centerClientY: number;
  startRadius: number;
  startAngleDeg: number;
  hasMoved: boolean;
}

export interface InteractiveStickerLayerProps {
  /** Target key: 'YYYY-MM' (page-wide month) or 'YYYY-MM-DD' (day stage). */
  targetKey?: string;
  /** Backward-compatible alias for targetKey (YYYY-MM-DD). */
  date?: string;
  stickers: PlacedSticker[];
  baseSize?: number;
  bounds?: StickerCanvasBounds;
  isPageWide?: boolean;
  className?: string;
  selectedInstanceId: string | null;
  onSelectInstance: (instanceId: string | null) => void;
  onUpdateSticker: (
    targetKey: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => void;
  onRemoveSticker: (targetKey: string, instanceId: string) => void;
  interactive?: boolean;
  showHintBadge?: boolean;
}

export const InteractiveStickerLayer: React.FC<InteractiveStickerLayerProps> = ({
  targetKey,
  date,
  stickers,
  baseSize,
  bounds,
  isPageWide = false,
  className = '',
  selectedInstanceId,
  onSelectInstance,
  onUpdateSticker,
  onRemoveSticker,
  interactive = true,
  showHintBadge = true,
}) => {
  const resolvedKey = targetKey ?? date ?? '';
  const resolvedBaseSize = baseSize ?? (isPageWide ? 56 : 42);

  const resolvedBounds = useMemo(
    () => ({
      minX: bounds?.minX ?? PLACED_STICKER_BOUNDS.MIN_X,
      maxX: bounds?.maxX ?? PLACED_STICKER_BOUNDS.MAX_X,
      minY: bounds?.minY ?? PLACED_STICKER_BOUNDS.MIN_Y,
      maxY: bounds?.maxY ?? PLACED_STICKER_BOUNDS.MAX_Y,
      minScale: bounds?.minScale ?? PLACED_STICKER_BOUNDS.MIN_SCALE,
      maxScale: bounds?.maxScale ?? PLACED_STICKER_BOUNDS.MAX_SCALE,
    }),
    [bounds]
  );

  const layerRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const draftRef = useRef<DraftTransform | null>(null);
  const [draftTransform, setDraftTransform] = useState<DraftTransform | null>(null);

  const hasSelectedInLayer =
    interactive &&
    selectedInstanceId !== null &&
    stickers.some((s) => s.instanceId === selectedInstanceId);

  // Keyboard support for selected sticker inside this layer (Delete / Escape)
  useEffect(() => {
    if (!hasSelectedInLayer || !selectedInstanceId) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        onSelectInstance(null);
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        SoundSynthesizer.playClickSound();
        onRemoveSticker(resolvedKey, selectedInstanceId);
        onSelectInstance(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hasSelectedInLayer, selectedInstanceId, resolvedKey, onRemoveSticker, onSelectInstance]);

  const setDraft = useCallback((next: DraftTransform | null) => {
    draftRef.current = next;
    setDraftTransform(next);
  }, []);

  const beginSession = useCallback(
    (
      mode: 'move' | 'resize' | 'rotate',
      sticker: PlacedSticker,
      e: React.PointerEvent<HTMLElement>
    ) => {
      if (!interactive) return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;

      e.stopPropagation();
      if (mode !== 'move') {
        e.preventDefault();
      }

      const layerEl = layerRef.current;
      if (!layerEl) return;

      const layerRect = layerEl.getBoundingClientRect();
      if (layerRect.width <= 0 || layerRect.height <= 0) return;

      onSelectInstance(sticker.instanceId);

      const centerClientX = layerRect.left + (sticker.x / 100) * layerRect.width;
      const centerClientY = layerRect.top + (sticker.y / 100) * layerRect.height;
      const startRadius = Math.max(
        14,
        Math.hypot(e.clientX - centerClientX, e.clientY - centerClientY)
      );
      const startAngleDeg =
        Math.atan2(e.clientY - centerClientY, e.clientX - centerClientX) * (180 / Math.PI);

      dragSessionRef.current = {
        mode,
        pointerId: e.pointerId,
        instanceId: sticker.instanceId,
        layerRect,
        startX: sticker.x,
        startY: sticker.y,
        startScale: sticker.scale,
        startRotation: sticker.rotation,
        offsetPxX: e.clientX - centerClientX,
        offsetPxY: e.clientY - centerClientY,
        centerClientX,
        centerClientY,
        startRadius,
        startAngleDeg,
        hasMoved: false,
      };

      setDraft({
        instanceId: sticker.instanceId,
        mode,
        x: sticker.x,
        y: sticker.y,
        scale: sticker.scale,
        rotation: sticker.rotation,
      });

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable in synthetic test environments
      }
    },
    [interactive, onSelectInstance, setDraft]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      e.stopPropagation();

      if (session.mode === 'move') {
        const nextCenterX = e.clientX - session.offsetPxX;
        const nextCenterY = e.clientY - session.offsetPxY;
        const rawX = ((nextCenterX - session.layerRect.left) / session.layerRect.width) * 100;
        const rawY = ((nextCenterY - session.layerRect.top) / session.layerRect.height) * 100;
        const nextX = round1(clamp(rawX, resolvedBounds.minX, resolvedBounds.maxX));
        const nextY = round1(clamp(rawY, resolvedBounds.minY, resolvedBounds.maxY));

        if (Math.abs(nextX - session.startX) >= 0.2 || Math.abs(nextY - session.startY) >= 0.2) {
          session.hasMoved = true;
        }

        setDraft({
          instanceId: session.instanceId,
          mode: 'move',
          x: nextX,
          y: nextY,
          scale: session.startScale,
          rotation: session.startRotation,
        });
        return;
      }

      if (session.mode === 'resize') {
        const currentRadius = Math.hypot(
          e.clientX - session.centerClientX,
          e.clientY - session.centerClientY
        );
        const ratio = currentRadius / session.startRadius;
        const nextScale = round2(
          clamp(session.startScale * ratio, resolvedBounds.minScale, resolvedBounds.maxScale)
        );

        if (Math.abs(nextScale - session.startScale) >= 0.01) {
          session.hasMoved = true;
        }

        setDraft({
          instanceId: session.instanceId,
          mode: 'resize',
          x: session.startX,
          y: session.startY,
          scale: nextScale,
          rotation: session.startRotation,
        });
        return;
      }

      if (session.mode === 'rotate') {
        const currentAngleDeg =
          Math.atan2(e.clientY - session.centerClientY, e.clientX - session.centerClientX) *
          (180 / Math.PI);
        const deltaDeg = currentAngleDeg - session.startAngleDeg;
        const nextRotation = normalizeRotationDeg(session.startRotation + deltaDeg);

        if (nextRotation !== session.startRotation) {
          session.hasMoved = true;
        }

        setDraft({
          instanceId: session.instanceId,
          mode: 'rotate',
          x: session.startX,
          y: session.startY,
          scale: session.startScale,
          rotation: nextRotation,
        });
      }
    },
    [resolvedBounds, setDraft]
  );

  const endSession = useCallback(
    (e: React.PointerEvent<HTMLElement>, commit: boolean) => {
      const session = dragSessionRef.current;
      if (!session || session.pointerId !== e.pointerId) return;

      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      const finalDraft = draftRef.current;
      dragSessionRef.current = null;
      setDraft(null);

      if (commit && session.hasMoved && finalDraft && finalDraft.instanceId === session.instanceId) {
        if (session.mode === 'move') {
          onUpdateSticker(resolvedKey, session.instanceId, {
            x: finalDraft.x,
            y: finalDraft.y,
          });
        } else if (session.mode === 'resize') {
          onUpdateSticker(resolvedKey, session.instanceId, {
            scale: finalDraft.scale,
          });
        } else if (session.mode === 'rotate') {
          onUpdateSticker(resolvedKey, session.instanceId, {
            rotation: finalDraft.rotation,
          });
        }
      }
    },
    [resolvedKey, onUpdateSticker, setDraft]
  );

  if (stickers.length === 0) {
    return null;
  }

  return (
    <div
      ref={layerRef}
      className={`mochi-sticker-canvas ${isPageWide ? 'is-page-wide' : ''} ${
        hasSelectedInLayer ? 'has-selection' : ''
      } ${className}`.trim()}
      aria-label="ชั้นสติกเกอร์ตกแต่ง"
    >
      {stickers.map((sticker) => {
        const isSelected = interactive && selectedInstanceId === sticker.instanceId;
        const isDrafting = draftTransform?.instanceId === sticker.instanceId;
        const activeX = isDrafting ? draftTransform.x : sticker.x;
        const activeY = isDrafting ? draftTransform.y : sticker.y;
        const activeScale = isDrafting ? draftTransform.scale : sticker.scale;
        const activeRotation = isDrafting ? draftTransform.rotation : sticker.rotation;
        const visualSize = Math.max(18, round1(resolvedBaseSize * activeScale));
        const meta = MOCHI_STICKER_META[sticker.stickerId];

        return (
          <div
            key={sticker.instanceId}
            className={`mochi-placed-sticker ${isSelected ? 'is-selected' : ''} ${
              isDrafting ? 'is-dragging' : ''
            }`.trim()}
            style={{
              left: `${activeX}%`,
              top: `${activeY}%`,
              width: `${visualSize}px`,
              height: `${visualSize}px`,
              transform: `translate(-50%, -50%) rotate(${activeRotation}deg)`,
              userSelect: 'none',
              WebkitUserSelect: 'none',
              touchAction: 'none',
            }}
            onPointerDown={(e) => beginSession('move', sticker, e)}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => endSession(e, true)}
            onPointerCancel={(e) => endSession(e, false)}
            onClick={(e) => {
              e.stopPropagation();
              if (interactive) {
                onSelectInstance(sticker.instanceId);
              }
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
            }}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-label={
              interactive
                ? `${meta.label} — ลากเพื่อย้าย หรือเลือกเพื่อย่อ-ขยายและหมุน`
                : meta.label
            }
            title={
              interactive
                ? `${meta.label} · ลากย้าย / มุมล่างย่อ-ขยาย / ด้านบนหมุน`
                : meta.label
            }
            onKeyDown={(e) => {
              if (!interactive) return;
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onSelectInstance(sticker.instanceId);
              }
            }}
          >
            <MochiSticker
              id={sticker.stickerId}
              size={visualSize}
              decorative
              className="mochi-placed-sticker-img"
            />

            {isSelected && (
              <>
                {/* Top Lollipop Rotate Handle */}
                <span className="mochi-sticker-rotate-stem" aria-hidden="true" />
                <button
                  type="button"
                  className="mochi-sticker-handle mochi-sticker-handle-rotate"
                  title="ลากเพื่อหมุน"
                  aria-label="ลากเพื่อหมุนสติกเกอร์"
                  style={{
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    touchAction: 'none',
                  }}
                  onPointerDown={(e) => beginSession('rotate', sticker, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => endSession(e, true)}
                  onPointerCancel={(e) => endSession(e, false)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <RotateCw size={12} strokeWidth={2.6} />
                </button>

                {/* Top-Right Delete Button */}
                <button
                  type="button"
                  className="mochi-sticker-handle mochi-sticker-handle-delete"
                  title="ลบสติกเกอร์"
                  aria-label="ลบสติกเกอร์ชิ้นนี้"
                  style={{
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    touchAction: 'none',
                  }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    SoundSynthesizer.playClickSound();
                    onRemoveSticker(resolvedKey, sticker.instanceId);
                    onSelectInstance(null);
                  }}
                >
                  <X size={12} strokeWidth={2.8} />
                </button>

                {/* Bottom-Right Corner Resize Handle */}
                <button
                  type="button"
                  className="mochi-sticker-handle mochi-sticker-handle-resize"
                  title="ลากเพื่อย่อ-ขยาย (สูงสุด 5 เท่า)"
                  aria-label="ลากเพื่อย่อ-ขยายสติกเกอร์"
                  style={{
                    userSelect: 'none',
                    WebkitUserSelect: 'none',
                    touchAction: 'none',
                  }}
                  onPointerDown={(e) => beginSession('resize', sticker, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => endSession(e, true)}
                  onPointerCancel={(e) => endSession(e, false)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span aria-hidden="true" style={{ fontSize: '11px', lineHeight: 1 }}>
                    ⤡
                  </span>
                </button>

                {/* Live scale / rotation readout badge while resizing or rotating */}
                {isDrafting && (draftTransform.mode === 'resize' || draftTransform.mode === 'rotate') && (
                  <span
                    className="mochi-sticker-transform-badge"
                    style={{ transform: `translateX(-50%) rotate(${-activeRotation}deg)` }}
                    aria-hidden="true"
                  >
                    {draftTransform.mode === 'resize'
                      ? `${activeScale.toFixed(1)}×`
                      : `${activeRotation}°`}
                  </span>
                )}
              </>
            )}
          </div>
        );
      })}

      {/* Floating Helpful Hint Pill when a sticker in this canvas is selected */}
      {hasSelectedInLayer && showHintBadge && (
        <div className="mochi-sticker-selected-hint" role="status" aria-live="polite">
          ลากย้ายอิสระ • มุมล่างย่อ-ขยาย (สูงสุด 5×) • ด้านบนหมุน • Delete เพื่อลบ
        </div>
      )}
    </div>
  );
};

export default InteractiveStickerLayer;
