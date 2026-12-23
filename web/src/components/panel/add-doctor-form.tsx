"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import uploadArea from "@/assets/panel/upload_area.svg";
import { api, showError } from "@/lib/api";
import { specialities } from "@/lib/specialities";

const input = "border rounded px-3 py-2";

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

export function AddDoctorForm() {
  const [preview, setPreview] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!preview) return toast.error("Please choose a picture");
    setBusy(true);
    try {
      await api("/admin/doctors", { method: "POST", body: new FormData(form) });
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
      <h1 className="mb-3 text-lg font-medium">Add Doctor</h1>
      <div className="bg-white px-8 py-8 border rounded w-full max-w-4xl text-gray-600">
        <label className="flex items-center gap-4 mb-8 text-gray-500 cursor-pointer w-fit">
          <Image
            className="w-16 h-16 object-cover bg-gray-100 rounded-full"
            src={preview ?? uploadArea}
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
            <input name="name" className={input} maxLength={100} required />
          </Field>
          <Field label="Speciality">
            <select name="speciality" className={input}>
              {specialities.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </Field>
          <Field label="Doctor Email">
            <input
              name="email"
              type="email"
              autoComplete="off"
              className={input}
              required
            />
          </Field>
          <Field label="Education">
            <input name="degree" className={input} maxLength={100} required />
          </Field>
          <Field label="Doctor Password">
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              className={input}
              minLength={8}
              maxLength={72}
              required
            />
          </Field>
          <Field label="Address">
            <input
              name="addressLine1"
              className={input}
              maxLength={200}
              required
            />
          </Field>
          <Field label="Experience">
            <select name="experience" className={input}>
              {Array.from({ length: 10 }, (_, i) => (
                <option key={i}>
                  {i + 1} {i ? "Years" : "Year"}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Address line 2">
            <input name="addressLine2" className={input} maxLength={200} />
          </Field>
          <Field label="Fees">
            <input
              name="fees"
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
          {busy ? "Adding..." : "Add Doctor"}
        </button>
      </div>
    </form>
  );
}
