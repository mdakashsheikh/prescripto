"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const messages: Record<string, string> = {
  PAID: "Payment received. Thank you!",
  PENDING: "Your payment is still being processed. Please check again shortly.",
  EXPIRED: "This payment page expired and you were not charged.",
  REFUNDING: "The appointment was cancelled, so we are refunding you.",
  REFUNDED: "The appointment was cancelled, so you have been refunded.",
  REFUND_FAILED: "The appointment was cancelled. We will arrange your refund.",
};

export function PaymentResult({ sessionId }: { sessionId: string }) {
  const [message, setMessage] = useState("Checking your payment...");

  useEffect(() => {
    api<{ status: string }>("/payments/verify", {
      method: "POST",
      body: { sessionId },
    })
      .then(({ status }) => setMessage(messages[status]))
      .catch((error: Error) => setMessage(error.message));
  }, [sessionId]);

  return (
    <div className="min-h-[50vh] flex flex-col items-center justify-center gap-6 text-center">
      <p className="text-xl text-gray-700">{message}</p>
      <Link
        href="/my-appointments"
        className="bg-primary text-white px-8 py-3 rounded-full"
      >
        My appointments
      </Link>
    </div>
  );
}
