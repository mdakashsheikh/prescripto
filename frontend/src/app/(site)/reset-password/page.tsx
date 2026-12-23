import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ResetPassword } from "@/components/site/account-recovery";

export const metadata: Metadata = { title: "New password" };

export default async function ResetPasswordPage({
  searchParams,
}: PageProps<"/reset-password">) {
  const { token } = await searchParams;
  if (typeof token !== "string") notFound();
  return <ResetPassword token={token} />;
}
