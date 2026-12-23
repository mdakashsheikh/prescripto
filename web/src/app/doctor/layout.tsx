import type { Metadata } from "next";
import { PanelShell } from "@/components/panel/shell";

export const metadata: Metadata = { title: "Doctor panel" };

export default function DoctorLayout({ children }: LayoutProps<"/doctor">) {
  return <PanelShell role="doctor">{children}</PanelShell>;
}
