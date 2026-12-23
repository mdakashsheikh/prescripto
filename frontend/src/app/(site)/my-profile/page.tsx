import type { Metadata } from "next";
import { ProfileEditor } from "@/components/site/profile-editor";

export const metadata: Metadata = { title: "My profile" };

export default function MyProfilePage() {
  return <ProfileEditor />;
}
