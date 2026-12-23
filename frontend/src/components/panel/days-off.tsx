"use client";

import { api, showError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { DoctorSelf } from "@/lib/types";

export function DaysOff({
  days,
  onChange,
}: {
  days: string[];
  onChange: (doctor: DoctorSelf) => void;
}) {
  const add = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    try {
      const body = Object.fromEntries(new FormData(form));
      onChange(
        await api<DoctorSelf>("/doctor/days-off", { method: "POST", body }),
      );
      form.reset();
    } catch (error) {
      showError(error);
    }
  };

  const remove = async (date: string) => {
    try {
      onChange(
        await api<DoctorSelf>(`/doctor/days-off/${date}`, { method: "DELETE" }),
      );
    } catch (error) {
      showError(error);
    }
  };

  return (
    <section className="border rounded-lg p-8 bg-white text-sm">
      <h2 className="text-lg font-medium text-gray-700">Days off</h2>
      <p className="mt-1">
        Nobody can book you on these days. Appointments you already have stay;
        cancel those from the Appointments page.
      </p>
      <ul className="mt-3 flex flex-col gap-1">
        {days.map((date) => (
          <li key={date} className="flex gap-3">
            {formatDate(date)}
            <button
              onClick={() => remove(date)}
              aria-label={`Remove ${formatDate(date)}`}
              className="text-red-600 underline"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="mt-3 flex gap-3">
        <input
          name="date"
          type="date"
          aria-label="Day off"
          className="border rounded px-3 py-2"
          required
        />
        <button className="border border-primary px-5 rounded-full">Add</button>
      </form>
    </section>
  );
}
