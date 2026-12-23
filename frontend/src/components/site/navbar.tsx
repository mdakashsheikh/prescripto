"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import cross from "@/assets/site/cross_icon.png";
import dropdown from "@/assets/site/dropdown_icon.svg";
import logo from "@/assets/site/logo.svg";
import menu from "@/assets/site/menu_icon.svg";
import noPhoto from "@/assets/site/profile_pic.png";
import { api, showError } from "@/lib/api";
import { usePatient } from "./patient";

const links = [
  { href: "/", label: "HOME" },
  { href: "/doctors", label: "ALL DOCTORS" },
  { href: "/about", label: "ABOUT" },
  { href: "/contact", label: "CONTACT" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { patient, reload } = usePatient();
  const [showMenu, setShowMenu] = useState(false);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const logout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
      router.push("/");
      reload();
    } catch (error) {
      showError(error);
    }
  };

  return (
    <header className="flex items-center justify-between text-sm py-4 mb-5 border-b border-b-gray-400">
      <Link href="/">
        <Image className="w-44" src={logo} alt="Prescripto" priority />
      </Link>

      <nav
        aria-label="Main"
        className="hidden md:flex items-start gap-5 font-medium"
      >
        {links.map(({ href, label }) => (
          <Link key={href} href={href}>
            <span className="block py-1">{label}</span>
            {isActive(href) && (
              <span className="block h-0.5 w-3/5 bg-primary m-auto" />
            )}
          </Link>
        ))}
      </nav>

      <div className="flex items-center gap-3">
        {patient && (
          <div className="group relative">
            <button className="flex items-center gap-2" aria-label="My account">
              <Image
                className="w-8 h-8 rounded-full object-cover"
                src={patient.image ?? noPhoto}
                width={64}
                height={64}
                alt=""
              />
              <Image src={dropdown} alt="" />
            </button>
            <div className="absolute top-0 right-0 pt-14 text-base font-medium text-gray-600 z-20 hidden group-hover:block group-focus-within:block">
              <div className="min-w-48 bg-stone-200 rounded flex flex-col items-start gap-4 p-4">
                <Link href="/my-profile" className="hover:text-black">
                  My Profile
                </Link>
                <Link href="/my-appointments" className="hover:text-black">
                  My Appointments
                </Link>
                <button onClick={logout} className="hover:text-black">
                  Logout
                </button>
              </div>
            </div>
          </div>
        )}
        {patient === null && (
          <Link
            href="/login"
            className="bg-primary text-white px-5 md:px-8 py-2 md:py-3 rounded-full font-light"
          >
            Create account
          </Link>
        )}
        <button
          className="md:hidden"
          onClick={() => setShowMenu(true)}
          aria-label="Open menu"
        >
          <Image className="w-6" src={menu} alt="" />
        </button>

        {showMenu && (
          <div className="md:hidden fixed inset-0 z-20 bg-white">
            <div className="flex items-center justify-between px-5 py-6">
              <Image className="w-36" src={logo} alt="Prescripto" />
              <button
                onClick={() => setShowMenu(false)}
                aria-label="Close menu"
              >
                <Image className="w-7" src={cross} alt="" />
              </button>
            </div>
            <nav
              aria-label="Main"
              className="flex flex-col items-center gap-2 mt-5 px-5 text-lg font-medium"
            >
              {links.map(({ href, label }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setShowMenu(false)}
                  className={`px-4 py-2 rounded ${isActive(href) ? "text-white bg-primary" : ""}`}
                >
                  {label}
                </Link>
              ))}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
