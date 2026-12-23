import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VerifyEmail } from "@/components/site/account-recovery";

export const metadata: Metadata = { title: "Confirm email" };

export default async function VerifyEmailPage({
  searchParams,
}: PageProps<"/verify-email">) {
  const { token } = await searchParams;
  if (typeof token !== "string") notFound();
  return <VerifyEmail token={token} />;
}
