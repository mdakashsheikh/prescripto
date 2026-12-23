"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import noPhoto from "@/assets/site/profile_pic.png";
import { api, showError } from "@/lib/api";
import { formatDate } from "@/lib/format";
import type { Profile } from "@/lib/types";
import { usePatient, useRequiredPatient } from "./patient";

const genders = { MALE: "Male", FEMALE: "Female", OTHER: "Other" };
const field = "bg-gray-100 rounded px-2 py-1 w-full max-w-64";
const heading = "text-neutral-500 underline mt-3";
const grid =
  "grid grid-cols-[1fr_3fr] items-center gap-y-3 mt-3 text-neutral-700";

export function ProfileEditor() {
  const patient = useRequiredPatient();
  const { setPatient } = usePatient();
  const [isEdit, setIsEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string>();

  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview);
  }, [preview]);

  if (!patient) return <p className="text-gray-500">Loading...</p>;

  const close = () => {
    setIsEdit(false);
    setPreview(undefined);
  };

  const save = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    // An empty file input still sends an empty file
    if (!(body.get("image") as File | null)?.size) body.delete("image");
    setBusy(true);
    try {
      setPatient(await api<Profile>("/profile", { method: "PATCH", body }));
      toast.success("Profile saved");
      close();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const photo = (
    <Image
      className="w-48 h-48 object-cover rounded"
      src={preview ?? patient.image ?? noPhoto}
      width={384}
      height={384}
      unoptimized={!!preview}
      alt="Profile picture"
    />
  );

  const resend = async () => {
    try {
      const { message } = await api<{ message: string }>(
        "/auth/resend-verification",
        // The email only lets the server count tries per account
        { method: "POST", body: { email: patient.email } },
      );
      toast.success(message);
    } catch (error) {
      showError(error);
    }
  };

  if (!isEdit) {
    return (
      <div className="max-w-lg flex flex-col gap-2 text-sm">
        {!patient.verified && (
          <p className="bg-amber-50 border border-amber-300 text-amber-900 rounded p-3 mb-2">
            Please confirm your email with the link we sent you.{" "}
            <button onClick={resend} className="underline">
              Send it again
            </button>
          </p>
        )}
        {photo}
        <h1 className="font-medium text-3xl text-neutral-800 mt-4">
          {patient.name}
        </h1>
        <hr className="bg-zinc-400 h-0.5 border-none" />
        <p className={heading}>CONTACT INFORMATION</p>
        <dl className={grid}>
          <dt className="font-medium">Email Id:</dt>
          <dd className="text-blue-500">{patient.email}</dd>
          <dt className="font-medium">Phone:</dt>
          <dd className="text-blue-500">{patient.phone ?? "-"}</dd>
          <dt className="font-medium">Address:</dt>
          <dd className="text-gray-500">
            {patient.addressLine1 || "-"}
            <br />
            {patient.addressLine2}
          </dd>
        </dl>
        <p className={heading}>BASIC INFORMATION</p>
        <dl className={grid}>
          <dt className="font-medium">Gender:</dt>
          <dd className="text-gray-500">
            {patient.gender ? genders[patient.gender] : "-"}
          </dd>
          <dt className="font-medium">Birthday:</dt>
          <dd className="text-gray-500">
            {patient.dob ? formatDate(patient.dob) : "-"}
          </dd>
        </dl>
        <div className="mt-10">
          <button
            onClick={() => setIsEdit(true)}
            className="border border-primary px-8 py-2 rounded-full hover:bg-primary hover:text-white transition-all"
          >
            Edit
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={save} className="max-w-lg flex flex-col gap-2 text-sm">
      <label className="w-48 cursor-pointer">
        {photo}
        <span className="block text-primary underline mt-1">
          Change picture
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
      <input
        name="name"
        aria-label="Name"
        defaultValue={patient.name}
        maxLength={100}
        required
        className="bg-gray-100 rounded px-2 text-3xl font-medium max-w-80 mt-4"
      />
      <hr className="bg-zinc-400 h-0.5 border-none" />
      <p className={heading}>CONTACT INFORMATION</p>
      <div className={grid}>
        <span className="font-medium">Email Id:</span>
        <span className="text-blue-500">{patient.email}</span>
        <label htmlFor="phone" className="font-medium">
          Phone:
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          defaultValue={patient.phone ?? ""}
          className={field}
        />
        <span className="font-medium">Address:</span>
        <div className="flex flex-col gap-1">
          <input
            name="addressLine1"
            aria-label="Address line 1"
            defaultValue={patient.addressLine1}
            maxLength={200}
            className={field}
          />
          <input
            name="addressLine2"
            aria-label="Address line 2"
            defaultValue={patient.addressLine2}
            maxLength={200}
            className={field}
          />
        </div>
      </div>
      <p className={heading}>BASIC INFORMATION</p>
      <div className={grid}>
        <label htmlFor="gender" className="font-medium">
          Gender:
        </label>
        <select
          id="gender"
          name="gender"
          defaultValue={patient.gender ?? ""}
          className={field}
        >
          <option value="">Not selected</option>
          {Object.entries(genders).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label htmlFor="dob" className="font-medium">
          Birthday:
        </label>
        <input
          id="dob"
          name="dob"
          type="date"
          min="1900-01-01"
          max={new Date().toISOString().slice(0, 10)}
          defaultValue={patient.dob ?? ""}
          className={field}
        />
      </div>
      <div className="mt-10 flex gap-3">
        <button
          disabled={busy}
          className="border border-primary px-8 py-2 rounded-full hover:bg-primary hover:text-white transition-all"
        >
          {busy ? "Saving..." : "Save Information"}
        </button>
        <button type="button" onClick={close} className="px-4 text-gray-500">
          Cancel
        </button>
      </div>
    </form>
  );
}
