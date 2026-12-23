"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";
import { api, ApiError, showError, useApi } from "@/lib/api";
import { formatTime, formatWeekday } from "@/lib/format";
import type { SlotDay } from "@/lib/types";
import { usePatient } from "./patient";

export function Booking({ doctorId }: { doctorId: string }) {
  const router = useRouter();
  const { patient } = usePatient();
  const {
    data: days,
    error,
    reload,
  } = useApi<SlotDay[]>(`/doctors/${doctorId}/slots`);
  const [date, setDate] = useState<string>();
  const [startsAt, setStartsAt] = useState<string>();
  const [busy, setBusy] = useState(false);

  if (error && !days) {
    return <p className="text-red-600">{error.message}</p>;
  }
  if (!days) return <p className="text-gray-500">Loading times...</p>;
  if (!days.length) {
    return (
      <p className="text-gray-500">
        This doctor is not taking appointments right now.
      </p>
    );
  }

  const open = days.filter((day) => day.slots.some((slot) => slot.available));
  const day = days.find((d) => d.date === date) ?? open[0] ?? days[0];
  const chosen = day.slots.find((s) => s.startsAt === startsAt && s.available);

  const book = async () => {
    const loginUrl = `/login?next=/appointment/${doctorId}`;
    if (patient === null) return router.push(loginUrl);
    if (!chosen) return toast.info("Please choose a time");
    setBusy(true);
    try {
      await api("/appointments", {
        method: "POST",
        body: { doctorId, startsAt: chosen.startsAt },
      });
      toast.success("Appointment booked");
      router.push("/my-appointments");
    } catch (reason) {
      showError(reason);
      if (reason instanceof ApiError && reason.status === 401) {
        router.push(loginUrl);
      }
      reload(); // the time may have been taken meanwhile
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex gap-3 items-center w-full overflow-x-auto no-scrollbar mt-4">
        {days.map((item) => (
          <button
            key={item.date}
            onClick={() => setDate(item.date)}
            disabled={!item.slots.length}
            aria-pressed={item === day}
            className={`text-center py-6 min-w-16 rounded-full ${item === day ? "bg-primary text-white" : "border border-gray-300"}`}
          >
            <span className="block">{formatWeekday(item.date)}</span>
            <span className="block">{Number(item.date.slice(8))}</span>
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3 w-full overflow-x-auto mt-4 pb-2">
        {day.slots.map((slot) => (
          <button
            key={slot.startsAt}
            onClick={() => setStartsAt(slot.startsAt)}
            disabled={!slot.available}
            aria-pressed={slot === chosen}
            className={`text-sm font-light shrink-0 px-5 py-2 rounded-full disabled:line-through ${slot === chosen ? "bg-primary text-white" : "text-gray-500 border border-gray-400"}`}
          >
            {formatTime(slot.time)}
          </button>
        ))}
        {!day.slots.length && (
          <p className="text-gray-500 text-sm">No times left on this day.</p>
        )}
      </div>
      <button
        onClick={book}
        disabled={busy}
        className="bg-primary text-white text-sm font-light px-14 py-3 rounded-full my-6"
      >
        {busy ? "Booking..." : "Book an appointment"}
      </button>
    </>
  );
}
