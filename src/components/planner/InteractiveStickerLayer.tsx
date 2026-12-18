'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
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
  MIN_X: 4,
  MAX_X: 96,
  MIN_Y: 8,
  MAX_Y: 94,
  MIN_SCALE: PLACED_STICKER_BOUNDS.MIN_SCALE,
  MAX_SCALE: PLACED_STICKER_BOUNDS.MAX_SCALE,
  MIN_ROTATION: PLACED_STICKER_BOUNDS.MIN_ROTATION,
  MAX_ROTATION: PLACED_STICKER_BOUNDS.MAX_ROTATION,
  ROTATION_SNAP_THRESHOLD_DEG: 4,
} as const;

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
  date: string;
  stickers: PlacedSticker[];
  baseSize?: number;
  selectedInstanceId: string | null;
  onSelectInstance: (instanceId: string | null) => void;
  onUpdateSticker: (
    date: string,
    instanceId: string,
    patch: Partial<Pick<PlacedSticker, 'x' | 'y' | 'scale' | 'rotation'>>
  ) => void;
  onRemoveSticker: (date: string, instanceId: string) => void;
  interactive?: boolean;
  showHintBadge?: boolean;
}

export const InteractiveStickerLayer: React.FC<InteractiveStickerLayerProps> = ({
  date,
  stickers,
  baseSize = 42,
  selectedInstanceId,
  onSelectInstance,
  onUpdateSticker,
  onRemoveSticker,
  interactive = true,
  showHintBadge = true,
}) => {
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
        onRemoveSticker(date, selectedInstanceId);
        onSelectInstance(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [hasSelectedInLayer, selectedInstanceId, date, onRemoveSticker, onSelectInstance]);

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
        12,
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
        const nextX = round1(
          clamp(rawX, INTERACTIVE_STICKER_LIMITS.MIN_X, INTERACTIVE_STICKER_LIMITS.MAX_X)
        );
        const nextY = round1(
          clamp(rawY, INTERACTIVE_STICKER_LIMITS.MIN_Y, INTERACTIVE_STICKER_LIMITS.MAX_Y)
        );

        if (Math.abs(nextX - session.startX) >= 0.3 || Math.abs(nextY - session.startY) >= 0.3) {
          session.hasMoved = true;
        }

        setDraft({
          instanceId: session.instanceId,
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
          clamp(
            session.startScale * ratio,
            INTERACTIVE_STICKER_LIMITS.MIN_SCALE,
            INTERACTIVE_STICKER_LIMITS.MAX_SCALE
          )
        );

        if (Math.abs(nextScale - session.startScale) >= 0.01) {
          session.hasMoved = true;
        }

        setDraft({
          instanceId: session.instanceId,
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
          x: session.startX,
          y: session.startY,
          scale: session.startScale,
          rotation: nextRotation,
        });
      }
    },
    [setDraft]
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
          onUpdateSticker(date, session.instanceId, {
            x: finalDraft.x,
            y: finalDraft.y,
          });
        } else if (session.mode === 'resize') {
          onUpdateSticker(date, session.instanceId, {
            scale: finalDraft.scale,
          });
        } else if (session.mode === 'rotate') {
          onUpdateSticker(date, session.instanceId, {
            rotation: finalDraft.rotation,
          });
        }
      }
    },
    [date, onUpdateSticker, setDraft]
  );

  if (stickers.length === 0) {
    return null;
  }

  return (
    <div
      ref={layerRef}
      className={`mochi-sticker-canvas ${hasSelectedInLayer ? 'has-selection' : ''}`.trim()}
      aria-label="ชั้นสติกเกอร์ตกแต่ง"
    >
      {stickers.map((sticker) => {
        const isSelected = interactive && selectedInstanceId === sticker.instanceId;
        const isDrafting = draftTransform?.instanceId === sticker.instanceId;
        const activeX = isDrafting ? draftTransform.x : sticker.x;
        const activeY = isDrafting ? draftTransform.y : sticker.y;
        const activeScale = isDrafting ? draftTransform.scale : sticker.scale;
        const activeRotation = isDrafting ? draftTransform.rotation : sticker.rotation;
        const invScale = activeScale > 0 ? round2(1 / activeScale) : 1;
        const meta = MOCHI_STICKER_META[sticker.stickerId];

        return (
          <div
            key={sticker.instanceId}
            className={`mochi-placed-sticker ${isSelected ? 'is-selected' : ''} ${
              isDrafting ? 'is-dragging' : ''
            }`.trim()}
            style={
              {
                left: `${activeX}%`,
                top: `${activeY}%`,
                width: `${baseSize}px`,
                height: `${baseSize}px`,
                transform: `translate(-50%, -50%) rotate(${activeRotation}deg) scale(${activeScale})`,
                '--mochi-inv-scale': String(invScale),
              } as React.CSSProperties
            }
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
              size={baseSize}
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
                  onPointerDown={(e) => beginSession('rotate', sticker, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => endSession(e, true)}
                  onPointerCancel={(e) => endSession(e, false)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <RotateCw size={11} strokeWidth={2.6} />
                </button>

                {/* Top-Right Delete Button */}
                <button
                  type="button"
                  className="mochi-sticker-handle mochi-sticker-handle-delete"
                  title="ลบสติกเกอร์"
                  aria-label="ลบสติกเกอร์ชิ้นนี้"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    SoundSynthesizer.playClickSound();
                    onRemoveSticker(date, sticker.instanceId);
                    onSelectInstance(null);
                  }}
                >
                  <X size={11} strokeWidth={2.8} />
                </button>

                {/* Bottom-Right Corner Resize Handle */}
                <button
                  type="button"
                  className="mochi-sticker-handle mochi-sticker-handle-resize"
                  title="ลากเพื่อย่อ-ขยาย"
                  aria-label="ลากเพื่อย่อ-ขยายสติกเกอร์"
                  onPointerDown={(e) => beginSession('resize', sticker, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={(e) => endSession(e, true)}
                  onPointerCancel={(e) => endSession(e, false)}
                  onClick={(e) => e.stopPropagation()}
                >
                  <span aria-hidden="true" style={{ fontSize: '10px', lineHeight: 1 }}>
                    ⤡
                  </span>
                </button>
              </>
            )}
          </div>
        );
      })}

      {/* Floating Helpful Hint Pill when a sticker in this canvas is selected */}
      {hasSelectedInLayer && showHintBadge && (
        <div className="mochi-sticker-selected-hint" role="status" aria-live="polite">
          ลากย้าย • มุมล่างย่อ-ขยาย • ด้านบนหมุน
        </div>
      )}
    </div>
  );
};

export default InteractiveStickerLayer;
