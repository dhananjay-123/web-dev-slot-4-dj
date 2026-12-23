import type { Metadata } from "next";
import { MyProfile } from "@/components/profile/MyProfile";
import { getPacks } from "@/levels/load";

export const metadata: Metadata = { title: "Your profile" };

export default function ProfilePage() {
  return <MyProfile levels={getPacks().flatMap((p) => p.levels)} />;
}
