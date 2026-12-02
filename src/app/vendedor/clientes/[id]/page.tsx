"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CustomerDetail } from "@/components/shared/customer-detail";

export default function SellerCustomerPage() {
  const params = useParams<{ id: string }>();
  return (
    <div className="grid gap-4">
      <Link href="/vendedor/clientes" className="inline-flex h-10 w-fit items-center gap-2 text-[15px] font-medium text-fg-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Clientes
      </Link>
      <CustomerDetail customerId={params.id} />
    </div>
  );
}
