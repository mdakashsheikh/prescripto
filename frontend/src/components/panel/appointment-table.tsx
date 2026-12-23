"use client";

import { useState } from "react";
import { useApi } from "@/lib/api";
import { ageFrom, formatDate, formatMoney, formatTime } from "@/lib/format";
import type { AppointmentPage, StaffRole } from "@/lib/types";
import { AppointmentActions, PaymentLabel } from "./appointment-actions";

const pageButton = "border rounded px-4 py-1.5 bg-white";

export function AppointmentTable({ role }: { role: StaffRole }) {
  const [page, setPage] = useState(1);
  const { data, error, reload } = useApi<AppointmentPage>(
    `/${role}/appointments?page=${page}`,
  );

  return (
    <>
      <h1 className="mb-3 text-lg font-medium">All Appointments</h1>
      <div className="bg-white border rounded text-sm overflow-x-auto max-w-6xl">
        <table className="w-full text-left text-gray-500">
          <thead className="border-b text-gray-700">
            <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:font-medium">
              <th>Patient</th>
              <th>Age</th>
              <th>Date & Time</th>
              {role === "admin" && <th>Doctor</th>}
              <th>Fees</th>
              <th>Payment</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {data?.items.map((item) => (
              <tr
                key={item.id}
                className="border-b last:border-0 hover:bg-gray-50 [&>td]:px-4 [&>td]:py-3"
              >
                <td className="text-gray-800">{item.patient.name}</td>
                <td>{ageFrom(item.patient.dob)}</td>
                <td className="whitespace-nowrap">
                  {formatDate(item.date)}, {formatTime(item.time)}
                </td>
                {role === "admin" && <td>{item.doctor.name}</td>}
                <td>{formatMoney(item.amount, item.currency)}</td>
                <td>
                  <PaymentLabel payment={item.payment} />
                </td>
                <td>
                  <AppointmentActions
                    item={item}
                    role={role}
                    onChange={reload}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data?.items.length && (
          <p className="px-4 py-6 text-gray-500">
            {data
              ? "No appointments yet."
              : (error?.message ?? "Loading...")}
          </p>
        )}
      </div>
      {data && data.pages > 1 && (
        <div className="flex items-center gap-4 mt-4 text-sm text-gray-600">
          <button
            className={pageButton}
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          Page {data.page} of {data.pages}
          <button
            className={pageButton}
            disabled={page >= data.pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
