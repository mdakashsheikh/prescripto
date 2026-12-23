import type { Metadata } from "next";
import { DoctorBrowser } from "@/components/site/doctor-browser";
import { getDoctors } from "@/lib/server-api";

export const metadata: Metadata = { title: "All doctors" };

export default async function DoctorsPage() {
  return <DoctorBrowser doctors={await getDoctors()} />;
}
