import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaymentResult } from "@/components/site/payment-result";

export const metadata: Metadata = { title: "Payment" };

export default async function PaymentSuccessPage({
  searchParams,
}: PageProps<"/payment/success">) {
  const { session_id: sessionId } = await searchParams;
  if (typeof sessionId !== "string") notFound();
  return <PaymentResult sessionId={sessionId} />;
}
