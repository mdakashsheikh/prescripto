"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "react-toastify";
import cancelIcon from "@/assets/panel/cancel_icon.svg";
import tick from "@/assets/panel/tick_icon.svg";
import { api, showError } from "@/lib/api";
import type { Appointment, StaffRole } from "@/lib/types";

const paymentText: Record<Appointment["payment"], string> = {
  UNPAID: "Cash",
  PAID: "Online",
  REFUNDING: "Refunding",
  REFUNDED: "Refunded",
  REFUND_FAILED: "Refund failed",
};

export function PaymentLabel({ payment }: Pick<Appointment, "payment">) {
  const failed = payment === "REFUND_FAILED";
  return (
    <span
      className={`text-xs border px-2 py-0.5 rounded-full whitespace-nowrap ${failed ? "border-red-500 text-red-600" : "border-primary"}`}
    >
      {paymentText[payment]}
    </span>
  );
}

/** Buttons while the appointment is booked, afterwards how it ended. */
export function AppointmentActions({
  item,
  role,
  onChange,
}: {
  item: Appointment;
  role: StaffRole;
  onChange: () => void;
}) {
  const [busy, setBusy] = useState(false);

  const run = async (action: "cancel" | "complete" | "refund") => {
    const refund = item.payment === "PAID" ? " and refund the patient" : "";
    if (
      action === "cancel" &&
      !confirm(`Cancel ${item.patient.name}'s appointment${refund}?`)
    ) {
      return;
    }
    setBusy(true);
    try {
      const { message } = await api<{ message: string }>(
        `/${role}/appointments/${item.id}/${action}`,
        { method: "POST" },
      );
      toast.success(message);
    } catch (error) {
      showError(error);
    }
    onChange();
    setBusy(false);
  };

  if (item.status === "CANCELLED") {
    return (
      <span className="text-red-600 text-xs font-medium">
        Cancelled
        {role === "admin" && item.payment === "REFUND_FAILED" && (
          <button
            disabled={busy}
            onClick={() => run("refund")}
            className="block underline text-primary"
          >
            Retry refund
          </button>
        )}
      </span>
    );
  }
  if (item.status === "COMPLETED") {
    return (
      <span className="text-green-700 text-xs font-medium">Completed</span>
    );
  }
  return (
    <div className="flex">
      <button
        disabled={busy}
        onClick={() => run("cancel")}
        aria-label="Cancel appointment"
      >
        <Image className="w-10" src={cancelIcon} alt="" />
      </button>
      {role === "doctor" && item.canComplete && (
        <button
          disabled={busy}
          onClick={() => run("complete")}
          aria-label="Mark as completed"
        >
          <Image className="w-10" src={tick} alt="" />
        </button>
      )}
    </div>
  );
}
