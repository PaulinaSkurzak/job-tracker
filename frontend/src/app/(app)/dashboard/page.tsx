import type { Metadata } from "next";

import { DashboardPage } from "./dashboard-page";

export const metadata: Metadata = { title: "Dashboard" };
// Skip the dev-only instant-navigation check: the app shell holds pages back until login is confirmed (see ../layout.tsx).
export const instant = false;

export default function Page() {
  return <DashboardPage />;
}
