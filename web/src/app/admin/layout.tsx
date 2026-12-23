import type { Metadata } from "next";
import { PanelShell } from "@/components/panel/shell";

export const metadata: Metadata = { title: "Admin panel" };

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return <PanelShell role="admin">{children}</PanelShell>;
}
