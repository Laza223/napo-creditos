"use client";

import { Banknote, Plus, ShoppingBag, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useUi } from "@/store/ui-store";

export function NewOperationButton({ size = "default" }: { size?: "default" | "lg" }) {
  const openSale = useUi((s) => s.openSale);
  const openLoan = useUi((s) => s.openLoan);
  const openCustomerForm = useUi((s) => s.openCustomerForm);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size={size}>
          <Plus /> Nueva operación
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem className="h-12 gap-3 text-[15px]" onSelect={() => openSale()}>
          <ShoppingBag className="size-5" /> Venta financiada
        </DropdownMenuItem>
        <DropdownMenuItem className="h-12 gap-3 text-[15px]" onSelect={() => openLoan()}>
          <Banknote className="size-5" /> Préstamo en efectivo
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="h-12 gap-3 text-[15px]" onSelect={openCustomerForm}>
          <UserPlus className="size-5" /> Cliente nuevo
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
