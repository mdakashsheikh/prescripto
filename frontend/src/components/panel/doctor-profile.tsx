"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "react-toastify";
import { api, showError, useApi } from "@/lib/api";
import { DaysOff } from "./days-off";
import type { DoctorSelf } from "@/lib/types";

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const halfHours = Array.from({ length: 49 }, (_, i) => i * 30);
const clock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${minutes % 60 ? "30" : "00"}`;

const input = "border rounded px-3 py-2 w-full";

export function DoctorProfile() {
  const {
    data: doctor,
    error,
    setData,
  } = useApi<DoctorSelf>("/doctor/profile");
  const [busy, setBusy] = useState(false);
  if (!doctor) {
    return <p className="text-gray-500">{error?.message ?? "Loading..."}</p>;
  }

  const save = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const saved = await api<DoctorSelf>("/doctor/profile", {
        method: "PATCH",
        body: {
          about: form.get("about"),
          fees: Number(form.get("fees")),
          addressLine1: form.get("addressLine1"),
          addressLine2: form.get("addressLine2"),
          available: form.has("available"),
          opensAt: Number(form.get("opensAt")),
          closesAt: Number(form.get("closesAt")),
          workDays: form.getAll("workDays").map(Number),
        },
      });
      setData(saved);
      toast.success("Profile saved");
    } catch (reason) {
      showError(reason);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 max-w-3xl text-gray-600">
      <Image
        className="bg-primary/80 w-full sm:max-w-64 rounded-lg"
        src={doctor.image}
        width={512}
        height={512}
        alt=""
      />
      <form
        onSubmit={save}
        className="border rounded-lg p-8 bg-white flex flex-col gap-4 text-sm"
      >
        <div>
          <h1 className="text-3xl font-medium text-gray-700">{doctor.name}</h1>
          <p className="mt-1">
            {doctor.degree} - {doctor.speciality} ({doctor.experience})
          </p>
        </div>
        <label>
          About
          <textarea
            name="about"
            rows={5}
            maxLength={3000}
            defaultValue={doctor.about}
            className={input}
            required
          />
        </label>
        <label>
          Appointment fee ({doctor.currency.toUpperCase()})
          <input
            name="fees"
            type="number"
            min={1}
            step={1}
            defaultValue={doctor.fees}
            className={input}
            required
          />
        </label>
        <label>
          Address
          <input
            name="addressLine1"
            maxLength={200}
            defaultValue={doctor.addressLine1}
            className={input}
            required
          />
        </label>
        <label>
          Address line 2
          <input
            name="addressLine2"
            maxLength={200}
            defaultValue={doctor.addressLine2}
            className={input}
          />
        </label>
        <div className="flex gap-4">
          {(["opensAt", "closesAt"] as const).map((name) => (
            <label key={name} className="flex-1">
              {name === "opensAt" ? "Opens at" : "Closes at"}
              <select name={name} defaultValue={doctor[name]} className={input}>
                {halfHours.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {clock(minutes)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <fieldset className="flex flex-wrap gap-4">
          <legend>Work days</legend>
          {weekdays.map((label, day) => (
            <label key={day} className="flex items-center gap-1">
              <input
                name="workDays"
                type="checkbox"
                value={day}
                defaultChecked={doctor.workDays.includes(day)}
              />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 w-fit">
          <input
            name="available"
            type="checkbox"
            defaultChecked={doctor.available}
          />
          Available for new appointments
        </label>
        <button
          disabled={busy}
          className="self-start bg-primary text-white px-10 py-2.5 rounded-full"
        >
          {busy ? "Saving..." : "Save"}
        </button>
      </form>
      <DaysOff days={doctor.daysOff} onChange={setData} />
    </div>
  );
}
