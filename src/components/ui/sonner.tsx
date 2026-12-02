"use client";

import { CircleCheck, Info, LoaderCircle, OctagonX, TriangleAlert } from "lucide-react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Avisos cortos. Los colores salen de los tokens del tema (ver globals.css). */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="top-center"
      offset={56}
      mobileOffset={52}
      icons={{
        success: <CircleCheck className="size-5 text-success-text" />,
        info: <Info className="size-5" />,
        warning: <TriangleAlert className="size-5 text-warning-text" />,
        error: <OctagonX className="size-5 text-danger-text" />,
        loading: <LoaderCircle className="size-5 animate-spin" />,
      }}
      toastOptions={{
        classNames: {
          toast: "!text-[0.9375rem] !leading-snug !shadow-lift",
          title: "!font-semibold",
          description: "!text-fg-muted !text-sm",
          actionButton: "!h-9 !rounded-lg !bg-ink !px-3 !text-sm !font-semibold !text-on-ink",
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
