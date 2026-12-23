"use client";

import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import add from "@/assets/panel/add_icon.svg";
import logo from "@/assets/panel/admin_logo.svg";
import appointment from "@/assets/panel/appointment_icon.svg";
import home from "@/assets/panel/home_icon.svg";
import people from "@/assets/panel/people_icon.svg";
import { api, showError, useApi } from "@/lib/api";
import type { StaffRole } from "@/lib/types";

const links: Record<
  StaffRole,
  { href: string; label: string; icon: StaticImageData }[]
> = {
  admin: [
    { href: "/admin", label: "Dashboard", icon: home },
    { href: "/admin/appointments", label: "Appointments", icon: appointment },
    { href: "/admin/add-doctor", label: "Add Doctor", icon: add },
    { href: "/admin/doctors", label: "Doctor List", icon: people },
  ],
  doctor: [
    { href: "/doctor", label: "Dashboard", icon: home },
    { href: "/doctor/appointments", label: "Appointments", icon: appointment },
    { href: "/doctor/profile", label: "Profile", icon: people },
  ],
};

/**
 * Frame around every admin and doctor page. The redirect is a convenience;
 * the API checks the role on each request.
 */
export function PanelShell({
  role,
  children,
}: {
  role: StaffRole;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data, error } = useApi<{ role: StaffRole }>("/staff/me");
  const denied = error?.status === 401 || (data && data.role !== role);

  useEffect(() => {
    if (denied) router.replace(`/staff/login?role=${role}`);
  }, [denied, role, router]);

  const logout = async () => {
    try {
      await api("/staff/logout", { method: "POST" });
      router.push(`/staff/login?role=${role}`);
    } catch (reason) {
      showError(reason);
    }
  };

  if (denied || !data) {
    return (
      <p className="p-10 text-gray-500">
        {error && !denied ? error.message : "Loading..."}
      </p>
    );
  }

  return (
    <div className="bg-[#F8F9FD] min-h-screen">
      <header className="flex justify-between items-center px-4 sm:px-10 py-3 border-b bg-white">
        <div className="flex items-center gap-2 text-xs">
          <Link href={`/${role}`}>
            <Image className="w-36 sm:w-40" src={logo} alt="Prescripto" />
          </Link>
          <p className="border px-2.5 py-0.5 rounded-full border-gray-500 text-gray-600 capitalize">
            {role}
          </p>
        </div>
        <button
          onClick={logout}
          className="bg-primary text-white text-sm px-5 sm:px-10 py-2 rounded-full"
        >
          Logout
        </button>
      </header>
      <div className="flex items-start">
        <nav className="min-h-[calc(100vh-61px)] bg-white border-r text-[#515151] pt-5 shrink-0">
          {links[role].map(({ href, label, icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={`flex items-center gap-3 py-3.5 px-3 md:px-9 md:min-w-72 ${pathname === href ? "bg-[#F2F3FF] border-r-4 border-primary" : ""}`}
            >
              <Image src={icon} alt="" />
              <span className="hidden md:block">{label}</span>
            </Link>
          ))}
        </nav>
        <main className="flex-1 min-w-0 p-5">{children}</main>
      </div>
    </div>
  );
}
