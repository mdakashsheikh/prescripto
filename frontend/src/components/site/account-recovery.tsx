"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "react-toastify";
import { api, showError } from "@/lib/api";
import { usePatient } from "./patient";

const card =
  "min-h-[60vh] max-w-sm m-auto flex flex-col justify-center gap-4 text-sm text-zinc-600";
const input = "border border-zinc-300 rounded w-full p-2 mt-1";
const button = "bg-primary text-white w-full py-2 rounded-md text-base";

export function ForgotPassword({ account }: { account: "patient" | "doctor" }) {
  const [message, setMessage] = useState<string>();
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    setBusy(true);
    try {
      const result = await api<{ message: string }>("/auth/forgot-password", {
        method: "POST",
        body: { email, account },
      });
      setMessage(result.message);
    } catch (error) {
      showError(error);
    }
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className={card}>
      <h1 className="text-2xl font-semibold">Forgot your password?</h1>
      {message ? (
        <p role="status">{message}.</p>
      ) : (
        <>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="email"
              className={input}
              required
            />
          </label>
          <button disabled={busy} className={button}>
            Send me a link
          </button>
        </>
      )}
    </form>
  );
}

export function ResetPassword({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const password = new FormData(event.currentTarget).get("password");
    setBusy(true);
    try {
      const { account } = await api<{ account: "patient" | "doctor" }>(
        "/auth/reset-password",
        { method: "POST", body: { token, password } },
      );
      toast.success("Password changed. Please log in.");
      router.push(account === "doctor" ? "/staff/login?role=doctor" : "/login");
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={card}>
      <h1 className="text-2xl font-semibold">Choose a new password</h1>
      <label>
        New password
        <input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          className={input}
          required
        />
      </label>
      <button disabled={busy} className={button}>
        Save password
      </button>
    </form>
  );
}

export function VerifyEmail({ token }: { token: string }) {
  const { reload } = usePatient();
  const [message, setMessage] = useState<string>();

  // Needs a click: mail scanners open links too, and it works only once
  const confirm = async () => {
    try {
      const result = await api<{ message: string }>("/auth/verify-email", {
        method: "POST",
        body: { token },
      });
      setMessage(result.message);
      reload();
    } catch (error) {
      setMessage((error as Error).message);
    }
  };

  return (
    <div className={card}>
      <h1 className="text-2xl font-semibold">Confirm your email</h1>
      {message ? (
        <p role="status">{message}</p>
      ) : (
        <button onClick={confirm} className={button}>
          Confirm
        </button>
      )}
      <Link href="/my-profile" className="text-primary underline">
        My profile
      </Link>
    </div>
  );
}
