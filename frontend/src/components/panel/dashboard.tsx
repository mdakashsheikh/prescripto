"use client";

import Image from "next/image";
import appointments from "@/assets/panel/appointments_icon.svg";
import doctorIcon from "@/assets/panel/doctor_icon.svg";
import earning from "@/assets/panel/earning_icon.svg";
import list from "@/assets/panel/list_icon.svg";
import patients from "@/assets/panel/patients_icon.svg";
import noPhoto from "@/assets/site/profile_pic.png";
import { useApi } from "@/lib/api";
import { formatDate, formatMoney, formatTime } from "@/lib/format";
import type { DashboardStats, StaffRole } from "@/lib/types";
import { AppointmentActions } from "./appointment-actions";

export function Dashboard({ role }: { role: StaffRole }) {
  const { data, error, reload } = useApi<DashboardStats>(`/${role}/dashboard`);
  if (!data) {
    return <p className="text-gray-500">{error?.message ?? "Loading..."}</p>;
  }

  const cards = [
    {
      icon: earning,
      value: formatMoney(data.earnings, data.currency),
      label: "Earnings",
    },
    ...(data.doctors === undefined
      ? []
      : [{ icon: doctorIcon, value: data.doctors, label: "Doctors" }]),
    { icon: appointments, value: data.appointments, label: "Appointments" },
    { icon: patients, value: data.patients, label: "Patients" },
  ];

  return (
    <>
      <h1 className="sr-only">Dashboard</h1>
      <div className="flex flex-wrap gap-3">
        {cards.map(({ icon, value, label }) => (
          <div
            key={label}
            className="flex items-center gap-2 bg-white p-4 min-w-52 rounded border-2 border-gray-100"
          >
            <Image className="w-14" src={icon} alt="" />
            <div>
              <p className="text-xl font-semibold text-gray-600">{value}</p>
              <p className="text-gray-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <section className="bg-white mt-10 border rounded max-w-4xl">
        <h2 className="flex items-center gap-2.5 px-4 py-4 border-b font-semibold">
          <Image src={list} alt="" /> Latest Bookings
        </h2>
        {!data.latest.length && (
          <p className="px-6 py-4 text-gray-500">No bookings yet.</p>
        )}
        {data.latest.map((item) => {
          const person = role === "admin" ? item.doctor : item.patient;
          return (
            <div
              key={item.id}
              className="flex items-center px-6 py-3 gap-3 hover:bg-gray-50"
            >
              <Image
                className="rounded-full w-10 h-10 object-cover object-top bg-indigo-50"
                src={person.image ?? noPhoto}
                width={80}
                height={80}
                alt=""
              />
              <div className="flex-1 text-sm">
                <p className="text-gray-800 font-medium">{person.name}</p>
                <p className="text-gray-600">
                  {formatDate(item.date)}, {formatTime(item.time)}
                </p>
              </div>
              <AppointmentActions item={item} role={role} onChange={reload} />
            </div>
          );
        })}
      </section>
    </>
  );
}
