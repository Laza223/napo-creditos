"use client";

import { useParams } from "next/navigation";
import { OperationDetailView } from "@/components/views/operation-detail";

export default function SellerOperationPage() {
  const { id } = useParams<{ id: string }>();
  return <OperationDetailView base="/vendedor" operationId={id} />;
}
