import type { Metadata } from "next";
import { StaffLoginForm } from "@/components/panel/staff-login-form";

export const metadata: Metadata = { title: "Staff login" };

export default async function StaffLoginPage({
  searchParams,
}: PageProps<"/staff/login">) {
  const { role } = await searchParams;
  return (
    <StaffLoginForm initialRole={role === "doctor" ? "doctor" : "admin"} />
  );
}
