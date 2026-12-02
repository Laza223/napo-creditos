import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Jerarquía de botones, igual en toda la app:
 *   primary       → la acción principal de la pantalla (una sola). Contraste de marca.
 *   secondary     → alternativa. Contorno fino, mismo alto.
 *   ghost         → terciaria. Solo texto.
 *   danger        → peligrosa. Texto rojo; recién se rellena (`danger-solid`) en el paso de confirmación.
 * Ningún botón mide menos de 48 px de alto.
 */
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-transparent font-semibold whitespace-nowrap select-none transition-[background-color,border-color,color,transform,opacity] duration-150 active:not-disabled:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary: "bg-ink text-on-ink hover:bg-ink/88",
        secondary: "border-line bg-transparent text-fg hover:bg-field",
        ghost: "text-fg hover:bg-field",
        danger: "text-danger-text hover:bg-danger-tint",
        "danger-solid": "bg-danger text-on-danger hover:bg-danger/88",
      },
      size: {
        sm: "h-12 px-4 text-[0.9375rem]",
        md: "h-12 px-5 text-base",
        lg: "h-14 px-6 text-[1.0625rem]",
        icon: "size-12",
      },
      block: { true: "w-full", false: "" },
    },
    defaultVariants: { variant: "primary", size: "md", block: false },
  },
);

type ButtonProps = React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** Muestra el giro de "trabajando" y bloquea el botón sin cambiarle el ancho. */
    loading?: boolean;
  };

function Button({
  className,
  variant,
  size,
  block,
  asChild = false,
  loading = false,
  disabled,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size, block }), className);
  if (asChild) {
    return (
      <Slot.Root data-slot="button" className={classes} {...props}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button
      data-slot="button"
      type={type}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <LoaderCircle className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export { Button, buttonVariants };
