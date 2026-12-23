"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect } from "react";
import { useApi } from "@/lib/api";
import type { Profile } from "@/lib/types";

interface PatientContext {
  /** undefined while loading, null when logged out */
  patient: Profile | null | undefined;
  setPatient: (patient: Profile) => void;
  reload: () => void;
}

const Context = createContext<PatientContext | null>(null);

export function PatientProvider({ children }: { children: React.ReactNode }) {
  const { data, error, reload, setData } = useApi<Profile>("/profile");
  const patient = error?.status === 401 ? null : data;
  return (
    <Context value={{ patient, setPatient: setData, reload }}>
      {children}
    </Context>
  );
}

export function usePatient() {
  const context = useContext(Context);
  if (!context) throw new Error("usePatient needs a PatientProvider");
  return context;
}

/** For pages that need a login: sends others to log in, then back here. */
export function useRequiredPatient() {
  const { patient } = usePatient();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (patient === null) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [patient, pathname, router]);
  return patient;
}
