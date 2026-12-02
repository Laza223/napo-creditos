"use client";

import { useParams } from "next/navigation";
import { OperationDetailView } from "@/components/views/operation-detail";

export default function OwnerOperationPage() {
  const { id } = useParams<{ id: string }>();
  return <OperationDetailView base="/admin" operationId={id} />;
}
