import { redirect } from "next/navigation";

/** Resume match is now the first tab of /resumes. Old links and bookmarks still land in the right place. */
export default function Page() {
  redirect("/resumes");
}
