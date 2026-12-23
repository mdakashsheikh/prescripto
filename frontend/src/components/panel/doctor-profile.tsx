"use client";

import Image from "next/image";
import { useState } from "react";
import { toast } from "react-toastify";
import { api, showError, useApi } from "@/lib/api";
import type { Doctor } from "@/lib/types";

const input = "border rounded px-3 py-2 w-full";

export function DoctorProfile() {
  const { data: doctor, error, setData } = useApi<Doctor>("/doctor/profile");
  const [busy, setBusy] = useState(false);
  if (!doctor) {
    return <p className="text-gray-500">{error?.message ?? "Loading..."}</p>;
  }

  const save = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    try {
      const saved = await api<Doctor>("/doctor/profile", {
        method: "PATCH",
        body: {
          about: form.get("about"),
          fees: Number(form.get("fees")),
          addressLine1: form.get("addressLine1"),
          addressLine2: form.get("addressLine2"),
          available: form.has("available"),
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
    <form
      onSubmit={save}
      className="flex flex-col gap-4 max-w-3xl text-gray-600"
    >
      <Image
        className="bg-primary/80 w-full sm:max-w-64 rounded-lg"
        src={doctor.image}
        width={512}
        height={512}
        alt=""
      />
      <div className="border rounded-lg p-8 bg-white flex flex-col gap-4 text-sm">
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
      </div>
    </form>
  );
}
