import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Jerarquía de botones, igual en toda la app (elegida por el dueño, botón por botón):
 *   primary       → abre algo o sigue un paso. Píldora blanca, borde negro y sombra firme: parece una tecla.
 *   secondary     → alternativa. Píldora gris suave, sin borde.
 *   ghost         → terciaria. Solo texto.
 *   whatsapp      → manda algo por WhatsApp. Píldora blanca con el ícono en un círculo verde.
 *   danger        → peligrosa. Texto rojo; la confirmación final es el deslizable rojo.
 * Lo que mueve plata (cobrar, rendir, vender, prestar, anular) no es un botón: es `SlideToConfirm`.
 * Ningún botón mide menos de 48 px de alto.
 */
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-semibold whitespace-nowrap select-none transition-[background-color,border-color,color,transform,box-shadow,opacity] duration-150 disabled:cursor-not-allowed disabled:opacity-45 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        primary:
          "mb-1 border-2 border-ink bg-surface text-fg shadow-[0_4px_0_var(--color-ink)] hover:bg-field active:not-disabled:translate-y-[3px] active:not-disabled:shadow-[0_1px_0_var(--color-ink)]",
        secondary: "bg-field text-fg hover:bg-line/70 active:not-disabled:scale-[0.98]",
        ghost: "text-fg hover:bg-field active:not-disabled:scale-[0.98]",
        whatsapp:
          "justify-start border-hairline bg-surface text-fg shadow-card hover:bg-field active:not-disabled:scale-[0.98] [&>svg:first-child]:size-10 [&>svg:first-child]:rounded-full [&>svg:first-child]:bg-whatsapp [&>svg:first-child]:p-2.5 [&>svg:first-child]:text-white",
        danger: "text-danger-text hover:bg-danger-tint active:not-disabled:scale-[0.98]",
        "danger-solid": "bg-danger text-on-danger hover:bg-danger/88 active:not-disabled:scale-[0.98]",
      },
      size: {
        sm: "h-12 px-4 text-[0.9375rem]",
        md: "h-12 px-5 text-base",
        lg: "h-14 px-6 text-[1.0625rem]",
        icon: "size-12",
      },
      block: { true: "w-full", false: "" },
    },
    compoundVariants: [
      { variant: "whatsapp", size: "lg", className: "pr-5 pl-1.5" },
      { variant: "whatsapp", size: ["sm", "md"], className: "pr-4 pl-1.5 [&>svg:first-child]:size-9 [&>svg:first-child]:p-2" },
    ],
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
