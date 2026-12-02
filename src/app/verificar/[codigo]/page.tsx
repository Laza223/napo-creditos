"use client";

import { useParams } from "next/navigation";
import { VerifyResult } from "@/components/views/verify-views";

export default function VerifyCodePage() {
  const { codigo } = useParams<{ codigo: string }>();
  return <VerifyResult code={decodeURIComponent(codigo)} />;
}
