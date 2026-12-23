"use client";

import { useApi } from "@/lib/api";
import { DoctorForm, type EditableDoctor } from "./doctor-form";

export function EditDoctor({ id }: { id: string }) {
  const { data, error } = useApi<EditableDoctor>(`/admin/doctors/${id}`);
  if (!data) {
    return <p className="text-gray-500">{error?.message ?? "Loading..."}</p>;
  }
  return <DoctorForm doctor={data} />;
}
