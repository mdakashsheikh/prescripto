import type { Metadata } from "next";
import { LoginForm } from "@/components/site/login-form";

export const metadata: Metadata = { title: "Login" };

export default async function LoginPage({
  searchParams,
}: PageProps<"/login">) {
  const { next } = await searchParams;
  // Only paths on this site, so a link can't send people elsewhere after login
  const isLocal = typeof next === "string" && /^\/(?![/\\])/.test(next);
  return <LoginForm next={isLocal ? next : "/"} />;
}
