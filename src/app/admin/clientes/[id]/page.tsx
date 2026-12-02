"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CustomerDetail } from "@/components/shared/customer-detail";

export default function OwnerCustomerPage() {
  const params = useParams<{ id: string }>();
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-4">
      <Link href="/admin/clientes" className="inline-flex h-10 w-fit items-center gap-2 text-[15px] font-medium text-fg-muted hover:text-ink">
        <ArrowLeft className="size-4" /> Clientes
      </Link>
      <CustomerDetail customerId={params.id} operationHref={(id) => `/admin/operaciones/${id}`} />
    </div>
  );
}
