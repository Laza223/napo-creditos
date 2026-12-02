"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/** Interruptor grande (52×32) con zona de toque de 48 px. Encendido = contraste de marca. */
function Switch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "relative inline-flex h-8 w-[3.25rem] shrink-0 items-center rounded-full border border-line bg-field transition-colors duration-150 after:absolute after:-inset-2 disabled:cursor-not-allowed disabled:opacity-45 data-[state=checked]:border-ink data-[state=checked]:bg-ink",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-6 translate-x-[3px] rounded-full bg-fg-muted transition-transform duration-150 data-[state=checked]:translate-x-[23px] data-[state=checked]:bg-on-ink"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
