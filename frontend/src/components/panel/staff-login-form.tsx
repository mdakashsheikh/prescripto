"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, showError } from "@/lib/api";
import type { StaffRole } from "@/lib/types";

const input = "border border-[#DADADA] rounded w-full p-2 mt-1";

export function StaffLoginForm({ initialRole }: { initialRole: StaffRole }) {
  const router = useRouter();
  const [role, setRole] = useState(initialRole);
  const [busy, setBusy] = useState(false);
  const other = role === "admin" ? "doctor" : "admin";

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      await api("/staff/login", { method: "POST", body: { ...fields, role } });
      router.push(`/${role}`);
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[80vh] flex items-center">
      <form onSubmit={submit} className="m-auto">
        <div className="flex flex-col gap-3 items-start p-8 min-w-[340px] sm:min-w-96 border rounded-lg text-[#5E5E5E] text-sm shadow-lg">
          <h1 className="text-2xl font-semibold m-auto">
            <span className="text-primary capitalize">{role}</span> Login
          </h1>
          <label className="w-full">
            Email
            <input
              name="email"
              type="email"
              autoComplete="username"
              className={input}
              required
            />
          </label>
          <label className="w-full">
            Password
            <input
              name="password"
              type="password"
              autoComplete="current-password"
              className={input}
              required
            />
          </label>
          <button
            disabled={busy}
            className="bg-primary text-white w-full py-2 rounded-md text-base"
          >
            Login
          </button>
          {role === "doctor" && (
            <Link
              href="/forgot-password?account=doctor"
              className="text-primary underline"
            >
              Forgot your password?
            </Link>
          )}
          <p>
            <span className="capitalize">{other}</span> Login{" "}
            <button
              type="button"
              className="text-primary underline"
              onClick={() => setRole(other)}
            >
              Click here
            </button>
          </p>
        </div>
      </form>
    </main>
  );
}
