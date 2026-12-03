"use client";

import { ArrowRight, Check } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const KNOB = 56; // px: el círculo
const INSET = 4; // px: aire entre el círculo y el borde
const THRESHOLD = 0.85; // qué tanto hay que arrastrar para que cuente

type Tone = "ink" | "danger";

const TONES: Record<Tone, { track: string; knob: string; fill: string; text: string }> = {
  ink: {
    track: "border-hairline bg-field",
    knob: "bg-ink text-on-ink",
    fill: "bg-ink/8",
    text: "text-fg",
  },
  danger: {
    track: "border-danger/25 bg-danger-tint",
    knob: "bg-danger text-on-danger",
    fill: "bg-danger/10",
    text: "text-danger-text",
  },
};

/**
 * Lo que mueve plata se confirma deslizando: cobrar, rendir, vender, prestar, anular.
 * Arrastrar el círculo hasta el final es un gesto que no se hace sin querer, así que no hace falta
 * un "¿Estás seguro?". Un toque solo hace que el círculo amague y explica el gesto.
 * Con teclado: Enter o Espacio confirman (quien usa teclado ya eligió el botón a propósito).
 */
export function SlideToConfirm({
  label,
  detail,
  onConfirm,
  disabled = false,
  tone = "ink",
  className,
}: {
  label: string;
  detail?: React.ReactNode;
  /** Devolvé `false` si la acción falló: el círculo vuelve al principio. */
  onConfirm: () => boolean | void;
  disabled?: boolean;
  tone?: Tone;
  className?: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startX: number; startOffset: number; moved: boolean } | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [hint, setHint] = useState(false);
  const styles = TONES[tone];

  const [trackWidth, setTrackWidth] = useState(0);
  const max = Math.max(0, trackWidth - KNOB - INSET * 2);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new ResizeObserver(() => setTrackWidth(track.clientWidth));
    observer.observe(track);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!hint) return;
    const timer = window.setTimeout(() => setHint(false), 2200);
    return () => window.clearTimeout(timer);
  }, [hint]);

  const confirm = useCallback(() => {
    setOffset(max);
    setDone(true);
    const result = onConfirm();
    if (result === false) {
      setDone(false);
      setOffset(0);
    }
  }, [max, onConfirm]);

  const locked = disabled || done;

  return (
    <div className={className}>
      <div
        ref={trackRef}
        role="button"
        tabIndex={locked ? -1 : 0}
        aria-disabled={locked || undefined}
        aria-label={`${label}${typeof detail === "string" ? `: ${detail}` : ""}. Deslizá el círculo hasta el final o apretá Enter.`}
        onKeyDown={(event) => {
          if (locked) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            confirm();
          }
        }}
        className={cn(
          "relative flex min-h-16 w-full touch-none items-center overflow-hidden rounded-full border-[1.5px] select-none",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink",
          styles.track,
          disabled && "opacity-50",
        )}
      >
        <span
          aria-hidden
          className={cn("absolute inset-y-0 left-0 rounded-full", styles.fill, !dragging && "transition-[width] duration-300")}
          style={{ width: offset + KNOB + INSET * 2 }}
        />
        <span
          aria-hidden
          className={cn(
            "pointer-events-none relative order-last mr-4 ml-4 flex min-w-0 flex-1 flex-col justify-center py-2 leading-tight transition-opacity",
            styles.text,
          )}
          style={{ opacity: Math.max(0.15, 1 - offset / Math.max(1, max * 0.7)) }}
        >
          <span className="text-base leading-tight font-bold text-balance">{hint ? "Arrastrá el círculo hasta el final" : label}</span>
          {detail && !hint ? <span className="text-[0.875rem] leading-tight font-semibold text-balance opacity-80">{detail}</span> : null}
        </span>
        <span
          key={nudge}
          aria-hidden
          onPointerDown={(event) => {
            if (locked) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { startX: event.clientX, startOffset: offset, moved: false };
            setDragging(true);
          }}
          onPointerMove={(event) => {
            if (!drag.current) return;
            const delta = event.clientX - drag.current.startX;
            if (Math.abs(delta) > 6) drag.current.moved = true;
            setOffset(Math.min(max, Math.max(0, drag.current.startOffset + delta)));
          }}
          onPointerUp={() => {
            if (!drag.current) return;
            const { moved } = drag.current;
            drag.current = null;
            setDragging(false);
            if (max > 0 && offset >= max * THRESHOLD) {
              confirm();
            } else {
              setOffset(0);
              if (!moved) {
                setNudge((value) => value + 1);
                setHint(true);
              }
            }
          }}
          onPointerCancel={() => {
            drag.current = null;
            setDragging(false);
            setOffset(0);
          }}
          className={cn(
            "relative z-10 grid shrink-0 cursor-grab place-items-center rounded-full shadow-[0_6px_14px_-6px_rgb(0_0_0/0.55)] active:cursor-grabbing",
            styles.knob,
            !dragging && "transition-transform duration-300 ease-out",
            nudge > 0 && offset === 0 && !dragging && "animate-nudge",
            locked && "cursor-default",
          )}
          style={{
            width: KNOB,
            height: KNOB,
            marginLeft: INSET,
            transform: nudge > 0 && offset === 0 && !dragging ? undefined : `translateX(${offset}px)`,
          }}
        >
          {done ? <Check className="size-7" strokeWidth={2.75} /> : <ArrowRight className="size-6" strokeWidth={2.5} />}
        </span>
      </div>
    </div>
  );
}
