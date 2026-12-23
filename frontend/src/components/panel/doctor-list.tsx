"use client";

import Image from "next/image";
import Link from "next/link";
import { toast } from "react-toastify";
import { api, showError, useApi } from "@/lib/api";
import type { Doctor } from "@/lib/types";

export function DoctorList() {
  const { data, error, reload } = useApi<Doctor[]>("/doctors");

  const setAvailable = async (doctor: Doctor, available: boolean) => {
    try {
      await api(`/admin/doctors/${doctor.id}/availability`, {
        method: "PATCH",
        body: { available },
      });
      toast.success("Availability changed");
    } catch (reason) {
      showError(reason);
    }
    reload();
  };

  const remove = async (doctor: Doctor) => {
    if (!confirm(`Remove ${doctor.name}? This cannot be undone.`)) return;
    try {
      await api(`/admin/doctors/${doctor.id}`, { method: "DELETE" });
      toast.success("Doctor removed");
    } catch (reason) {
      showError(reason);
    }
    reload();
  };

  return (
    <>
      <h1 className="text-lg font-medium">All Doctors</h1>
      {!data && (
        <p className="text-gray-500">{error?.message ?? "Loading..."}</p>
      )}
      <div className="grid grid-cols-auto gap-4 pt-5 gap-y-6">
        {data?.map((doctor) => (
          <div
            key={doctor.id}
            className="border border-indigo-200 rounded-xl overflow-hidden bg-white"
          >
            <Image
              className="bg-indigo-50 w-full aspect-square object-cover object-top hover:bg-primary transition-all duration-500"
              src={doctor.image}
              width={400}
              height={400}
              alt=""
            />
            <div className="p-4">
              <p className="text-neutral-800 text-lg font-medium">
                {doctor.name}
              </p>
              <p className="text-zinc-600 text-sm">{doctor.speciality}</p>
              <label className="mt-2 flex items-center gap-1 text-sm w-fit cursor-pointer">
                <input
                  type="checkbox"
                  checked={doctor.available}
                  onChange={(e) => setAvailable(doctor, e.target.checked)}
                />
                Available
              </label>
              <div className="mt-3 flex gap-4 text-sm">
                <Link
                  href={`/admin/doctors/${doctor.id}`}
                  className="text-primary underline"
                >
                  Edit
                </Link>
                <button
                  onClick={() => remove(doctor)}
                  className="text-red-600 underline"
                >
                  Remove
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
