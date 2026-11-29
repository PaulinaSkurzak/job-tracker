import type { Metadata } from "next";

import { BoardPage } from "./board-page";

export const metadata: Metadata = { title: "Board" };
// Skip the dev-only instant-navigation check: the app shell holds pages back until login is confirmed (see ../layout.tsx).
export const instant = false;

export default function Page() {
  return <BoardPage />;
}
