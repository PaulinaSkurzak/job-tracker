"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { ManageTab } from "./manage-tab";
import { MatchTab } from "./match-tab";

const TABS = ["match", "manage"] as const;
type Tab = (typeof TABS)[number];

/**
 * One page for everything resume-related: scoring a posting against your resumes (Match) and editing them
 * (My resumes). The open tab lives in the URL (?tab=manage), so links can point at a tab and Back works.
 */
export function ResumesPage() {
  const router = useRouter();
  const pathname = usePathname();
  const param = useSearchParams().get("tab");
  const tab: Tab = TABS.includes(param as Tab) ? (param as Tab) : "match";

  function selectTab(next: string) {
    // replace, not push: switching tabs shouldn't fill the browser history.
    router.replace(next === "match" ? pathname : `${pathname}?tab=${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
      <Tabs value={tab} onValueChange={selectTab}>
        <TabsList>
          <TabsTrigger value="match">Match</TabsTrigger>
          <TabsTrigger value="manage">My resumes</TabsTrigger>
        </TabsList>
        <TabsContent value="match">
          <MatchTab />
        </TabsContent>
        <TabsContent value="manage">
          <ManageTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
