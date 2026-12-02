"use client";

import { useParams } from "next/navigation";
import { CustomerDetailView } from "@/components/views/people-views";

export default function SellerCustomerPage() {
  const { id } = useParams<{ id: string }>();
  return <CustomerDetailView base="/vendedor" customerId={id} />;
}
