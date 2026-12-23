"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, showError } from "@/lib/api";
import type { Profile } from "@/lib/types";
import { usePatient } from "./patient";

const input = "border border-zinc-300 rounded w-full p-2 mt-1";

export function LoginForm({ next }: { next: string }) {
  const router = useRouter();
  const { setPatient } = usePatient();
  const [isSignUp, setIsSignUp] = useState(true);
  const [busy, setBusy] = useState(false);
  const title = isSignUp ? "Create Account" : "Login";

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    try {
      await api(isSignUp ? "/auth/register" : "/auth/login", {
        method: "POST",
        body,
      });
      // Before moving on, or a page that needs a login would send us back here
      setPatient(await api<Profile>("/profile"));
      router.push(next);
    } catch (error) {
      showError(error);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="min-h-[80vh] flex items-center">
      <div className="flex flex-col gap-3 m-auto items-start p-8 min-w-[340px] sm:min-w-96 border rounded-xl text-zinc-600 text-sm shadow-lg">
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p>Please {isSignUp ? "sign up" : "log in"} to book appointment</p>
        {isSignUp && (
          <label className="w-full">
            Full Name
            <input
              name="name"
              className={input}
              autoComplete="name"
              maxLength={100}
              required
            />
          </label>
        )}
        <label className="w-full">
          Email
          <input
            name="email"
            type="email"
            className={input}
            autoComplete="email"
            required
          />
        </label>
        <label className="w-full">
          Password
          <input
            name="password"
            type="password"
            className={input}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            minLength={isSignUp ? 8 : undefined}
            maxLength={72}
            required
          />
        </label>
        <button
          disabled={busy}
          className="bg-primary text-white w-full py-2 rounded-md text-base"
        >
          {title}
        </button>
        {!isSignUp && (
          <Link href="/forgot-password" className="text-primary underline">
            Forgot your password?
          </Link>
        )}
        <p>
          {isSignUp ? "Already have an account? " : "Create a new account? "}
          <button
            type="button"
            onClick={() => setIsSignUp(!isSignUp)}
            className="text-primary underline"
          >
            {isSignUp ? "Login here" : "Click here"}
          </button>
        </p>
      </div>
    </form>
  );
}
