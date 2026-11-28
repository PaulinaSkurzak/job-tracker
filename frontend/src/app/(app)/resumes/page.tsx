import type { Metadata } from "next";
import { Suspense } from "react";

import { ResumesPage } from "./resumes-page";

export const metadata: Metadata = { title: "Resumes" };

export default function Page() {
  // ResumesPage reads ?tab= from the URL. Next.js needs that inside a Suspense boundary so the rest of the
  // page can still be prerendered at build time.
  return (
    <Suspense>
      <ResumesPage />
    </Suspense>
  );
}
