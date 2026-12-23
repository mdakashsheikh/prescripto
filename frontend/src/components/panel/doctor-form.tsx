"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import uploadArea from "@/assets/panel/upload_area.svg";
import { api, showError } from "@/lib/api";
import { specialities } from "@/lib/specialities";
import type { Doctor } from "@/lib/types";

export type EditableDoctor = Doctor & { email: string };

const input = "border rounded px-3 py-2";

function experiences(doctor?: Doctor) {
  const years = Array.from(
    { length: 10 },
    (_, i) => `${i + 1} ${i ? "Years" : "Year"}`,
  );
  // Keep a value from elsewhere that isn't one of the choices
  return doctor && !years.includes(doctor.experience)
    ? [doctor.experience, ...years]
    : years;
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1">
      {label}
      {children}
    </label>
  );
}

/** Adds a doctor, or edits the given one. */
export function DoctorForm({ doctor }: { doctor?: EditableDoctor }) {
  const router = useRouter();
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!preview && !doctor) return toast.error("Please choose a picture");
    setBusy(true);
    try {
      const body = new FormData(form);
      // An empty file input still sends an empty file
      if (!(body.get("image") as File | null)?.size) body.delete("image");
      if (doctor) {
        await api(`/admin/doctors/${doctor.id}`, { method: "PATCH", body });
        toast.success("Doctor saved");
        router.push("/admin/doctors");
        return;
      }
      await api("/admin/doctors", { method: "POST", body });
      toast.success("Doctor added");
      form.reset();
      setPreview(undefined);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <h1 className="mb-3 text-lg font-medium">
        {doctor ? `Edit ${doctor.name}` : "Add Doctor"}
      </h1>
      <div className="bg-white px-8 py-8 border rounded w-full max-w-4xl text-gray-600">
        <label className="flex items-center gap-4 mb-8 text-gray-500 cursor-pointer w-fit">
          <Image
            className="w-16 h-16 object-cover bg-gray-100 rounded-full"
            src={preview ?? doctor?.image ?? uploadArea}
            width={64}
            height={64}
            unoptimized
            alt=""
          />
          <span>
            Upload doctor <br /> picture
          </span>
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              setPreview(file && URL.createObjectURL(file));
            }}
          />
        </label>

        <div className="grid lg:grid-cols-2 gap-x-10 gap-y-4">
          <Field label="Doctor Name">
            <input
              name="name"
              defaultValue={doctor?.name}
              className={input}
              maxLength={100}
              required
            />
          </Field>
          <Field label="Speciality">
            <select
              name="speciality"
              defaultValue={doctor?.speciality}
              className={input}
            >
              {specialities.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
          <Field label="Doctor Email">
            <input
              name="email"
              defaultValue={doctor?.email}
              type="email"
              autoComplete="off"
              className={input}
              required
            />
          </Field>
          <Field label="Education">
            <input
              name="degree"
              defaultValue={doctor?.degree}
              className={input}
              maxLength={100}
              required
            />
          </Field>
          <Field
            label={
              doctor
                ? "New password (empty keeps the old one)"
                : "Doctor Password"
            }
          >
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              className={input}
              minLength={8}
              maxLength={72}
              required={!doctor}
            />
          </Field>
          <Field label="Address">
            <input
              name="addressLine1"
              defaultValue={doctor?.addressLine1}
              className={input}
              maxLength={200}
              required
            />
          </Field>
          <Field label="Experience">
            <select
              name="experience"
              defaultValue={doctor?.experience}
              className={input}
            >
              {experiences(doctor).map((years) => (
                <option key={years}>{years}</option>
              ))}
            </select>
          </Field>
          <Field label="Address line 2">
            <input
              name="addressLine2"
              defaultValue={doctor?.addressLine2}
              className={input}
              maxLength={200}
            />
          </Field>
          <Field label="Fees">
            <input
              name="fees"
              defaultValue={doctor?.fees}
              type="number"
              min={1}
              step={1}
              className={input}
              required
            />
          </Field>
        </div>

        <div className="mt-4">
          <Field label="About Doctor">
            <textarea
              name="about"
              defaultValue={doctor?.about}
              rows={5}
              maxLength={3000}
              className={input}
              required
            />
          </Field>
        </div>
        <button
          disabled={busy}
          className="bg-primary px-10 py-3 mt-4 text-white rounded-full"
        >
          {busy ? "Saving..." : doctor ? "Save" : "Add Doctor"}
        </button>
      </div>
    </form>
  );
}
