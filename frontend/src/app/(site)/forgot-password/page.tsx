import type { Metadata } from "next";
import { ForgotPassword } from "@/components/site/account-recovery";

export const metadata: Metadata = { title: "Forgot password" };

export default async function ForgotPasswordPage({
  searchParams,
}: PageProps<"/forgot-password">) {
  const { account } = await searchParams;
  return (
    <ForgotPassword account={account === "doctor" ? "doctor" : "patient"} />
  );
}
