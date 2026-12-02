"use client";

import { useParams } from "next/navigation";
import { CustomerDetailView } from "@/components/views/people-views";

export default function OwnerCustomerPage() {
  const { id } = useParams<{ id: string }>();
  return <CustomerDetailView base="/admin" customerId={id} />;
}
