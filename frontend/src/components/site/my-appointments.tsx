"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "react-toastify";
import { api, showError, useApi } from "@/lib/api";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import type { Appointment } from "@/lib/types";
import { useRequiredPatient } from "./patient";

const button =
  "text-sm text-stone-500 text-center sm:min-w-48 py-2 border rounded transition-all duration-300";

const paymentText: Record<Appointment["payment"], string | null> = {
  UNPAID: null,
  PAID: "Paid",
  REFUNDING: "Refund in progress",
  REFUNDED: "Refunded",
  REFUND_FAILED: "Refund pending, we will contact you",
};

export function MyAppointments() {
  const patient = useRequiredPatient();
  const { data, error, reload } = useApi<Appointment[]>("/appointments");
  const [busyId, setBusyId] = useState<string>();

  const cancel = async (item: Appointment) => {
    if (!confirm(`Cancel your appointment with ${item.doctor.name}?`)) return;
    setBusyId(item.id);
    try {
      await api(`/appointments/${item.id}/cancel`, { method: "POST" });
      toast.success("Appointment cancelled");
    } catch (reason) {
      showError(reason);
    }
    reload();
    setBusyId(undefined);
  };

  const pay = async (item: Appointment) => {
    setBusyId(item.id);
    try {
      const { url } = await api<{ url: string }>(
        `/appointments/${item.id}/checkout`,
        { method: "POST" },
      );
      window.location.assign(url);
    } catch (reason) {
      showError(reason);
      reload();
      setBusyId(undefined);
    }
  };

  return (
    <div>
      <h1 className="pb-3 mt-12 font-medium text-zinc-700 border-b">
        My Appointments
      </h1>
      {patient && error && !data && (
        <p className="py-4 text-red-600">{error.message}</p>
      )}
      {!data && !error && <p className="py-4 text-gray-500">Loading...</p>}
      {data?.length === 0 && (
        <p className="py-4 text-gray-500">You have no appointments yet.</p>
      )}
      {data?.map((item) => (
        <div
          key={item.id}
          className="grid grid-cols-[1fr_2fr] gap-4 sm:flex sm:gap-6 py-2 border-b"
        >
          <Image
            className="w-32 h-32 object-cover object-top bg-indigo-50"
            src={item.doctor.image}
            width={256}
            height={256}
            alt=""
          />
          <div className="flex-1 text-sm text-zinc-600">
            <p className="text-neutral-800 font-semibold">{item.doctor.name}</p>
            <p>{item.doctor.speciality}</p>
            <p className="text-zinc-700 font-medium mt-1">Address:</p>
            <p className="text-xs">{item.doctor.addressLine1}</p>
            <p className="text-xs">{item.doctor.addressLine2}</p>
            <p className="text-xs mt-1">
              <span className="text-sm text-neutral-700 font-medium">
                Date & Time:
              </span>{" "}
              {formatDate(item.date)} | {formatTime(item.time)}
            </p>
          </div>
          <div className="col-span-2 flex flex-col gap-2 justify-end">
            {paymentText[item.payment] && (
              <p className="text-sm text-center py-2 rounded bg-indigo-50 text-stone-600">
                {paymentText[item.payment]}
              </p>
            )}
            {item.status === "BOOKED" && item.payment === "UNPAID" && (
              <button
                onClick={() => pay(item)}
                disabled={busyId === item.id}
                className={`${button} hover:bg-primary hover:text-white`}
              >
                Pay Online ({formatMoney(item.amount, item.currency)})
              </button>
            )}
            {item.canCancel && (
              <button
                onClick={() => cancel(item)}
                disabled={busyId === item.id}
                className={`${button} hover:bg-red-600 hover:text-white`}
              >
                Cancel appointment
              </button>
            )}
            {item.status === "CANCELLED" && (
              <p className="text-sm text-center py-2 border border-red-400 rounded text-red-600">
                Appointment cancelled
              </p>
            )}
            {item.status === "COMPLETED" && (
              <p className="text-sm text-center py-2 border border-green-500 rounded text-green-700">
                Completed
              </p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
