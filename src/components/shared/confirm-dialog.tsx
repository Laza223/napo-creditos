"use client";

import { useState } from "react";
import type * as React from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

/**
 * Confirmación para acciones delicadas. Con `reasonLabel`, el motivo es obligatorio
 * (anular pagos, rechazar préstamos, habilitar comisiones por excepción).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  tone = "default",
  reasonLabel,
  reasonPlaceholder,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmLabel: string;
  tone?: "default" | "destructive";
  reasonLabel?: string;
  reasonPlaceholder?: string;
  /** Devolver `false` deja el diálogo abierto (por ejemplo, si el comando falló). */
  onConfirm: (reason: string) => boolean | void;
}) {
  const [reason, setReason] = useState("");
  const needsReason = Boolean(reasonLabel);
  const canConfirm = !needsReason || reason.trim().length >= 3;

  function close(next: boolean) {
    if (!next) setReason("");
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="gap-5 p-6 sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg font-semibold text-ink">{title}</DialogTitle>
          {description ? (
            <DialogDescription className="text-[15px] leading-relaxed text-fg-muted">
              {description}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {needsReason ? (
          <div className="grid gap-2">
            <Label htmlFor="confirm-reason" className="text-sm font-medium text-ink">
              {reasonLabel}
            </Label>
            <Textarea
              id="confirm-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder={reasonPlaceholder}
              className="min-h-20"
              autoFocus
            />
          </div>
        ) : null}
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" size="lg" onClick={() => close(false)}>
            Volver
          </Button>
          <Button
            size="lg"
            variant={tone === "destructive" ? "destructive" : "default"}
            disabled={!canConfirm}
            onClick={() => {
              if (onConfirm(reason.trim()) !== false) close(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
