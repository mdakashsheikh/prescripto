"use client";

import Link from "next/link";
import { useState } from "react";
import { specialities } from "@/lib/specialities";
import type { Doctor } from "@/lib/types";
import { DoctorCard } from "./doctor-card";

export function DoctorBrowser({
  doctors,
  speciality,
}: {
  doctors: Doctor[];
  speciality?: string;
}) {
  const [showFilter, setShowFilter] = useState(false);
  return (
    <div>
      <h1 className="text-gray-600">Browse through the doctors specialist.</h1>
      <div className="flex flex-col sm:flex-row items-start gap-5 mt-5">
        <button
          className={`py-1 px-3 border rounded text-sm transition-all sm:hidden ${showFilter ? "bg-primary text-white" : ""}`}
          onClick={() => setShowFilter((shown) => !shown)}
        >
          Filters
        </button>
        <nav
          aria-label="Specialities"
          className={`flex-col gap-4 text-sm text-gray-600 w-full sm:w-auto shrink-0 ${showFilter ? "flex" : "hidden sm:flex"}`}
        >
          {specialities.map(({ name }) => (
            <Link
              key={name}
              // Choosing the current filter again clears it
              href={name === speciality ? "/doctors" : `/doctors/${name}`}
              className={`pl-3 py-1.5 pr-16 border border-gray-300 rounded transition-all ${name === speciality ? "bg-indigo-100 text-black" : ""}`}
            >
              {name}
            </Link>
          ))}
        </nav>
        <div className="w-full grid grid-cols-auto gap-4 gap-y-6">
          {doctors.map((doctor) => (
            <DoctorCard key={doctor.id} doctor={doctor} />
          ))}
          {!doctors.length && (
            <p className="text-gray-500 col-span-full">No doctors found.</p>
          )}
        </div>
      </div>
    </div>
  );
}
