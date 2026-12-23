import type { Metadata } from "next";
import { MyAppointments } from "@/components/site/my-appointments";

export const metadata: Metadata = { title: "My appointments" };

export default function MyAppointmentsPage() {
  return <MyAppointments />;
}
