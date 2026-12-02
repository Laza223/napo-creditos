"use client";

import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

type Tone = "yes" | "no" | "neutral";

const CIRCLE: Record<Tone, string> = {
  yes: "bg-ink text-on-ink shadow-[0_8px_16px_-8px_rgb(0_0_0/0.6)]",
  no: "border-2 border-danger bg-surface text-danger-text",
  neutral: "bg-field text-fg",
};

const LABEL: Record<Tone, string> = {
  yes: "text-fg",
  no: "text-danger-text",
  neutral: "text-fg",
};

export interface Decision {
  label: string;
  icon: LucideIcon;
  tone: Tone;
  onClick: () => void;
}

/**
 * Decisión de sí o no en un toque, como atender o cortar una llamada: dos círculos grandes y
 * bien separados, con la palabra abajo. Lo que se decide acá tiene "Deshacer" unos segundos.
 */
export function DecisionButtons({ options, className }: { options: Decision[]; className?: string }) {
  return (
    <div className={cn("flex items-start justify-center gap-14", className)}>
      {options.map((option) => (
        <button
          key={option.label}
          type="button"
          onClick={option.onClick}
          className="group flex min-w-20 flex-col items-center gap-2 rounded-2xl p-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          <span
            className={cn(
              "grid size-16 place-items-center rounded-full transition-transform group-active:scale-95",
              CIRCLE[option.tone],
            )}
          >
            <option.icon className="size-7" strokeWidth={option.tone === "yes" ? 2.75 : 2.5} aria-hidden />
          </span>
          <span className={cn("text-[0.9375rem] leading-tight font-bold", LABEL[option.tone])}>{option.label}</span>
        </button>
      ))}
    </div>
  );
}
