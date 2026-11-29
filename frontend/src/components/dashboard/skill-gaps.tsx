import Link from "next/link";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Dashboard } from "@/lib/dashboard";

/** The skills postings ask for most often that the active resume lacks: what to learn or add a project for next. */
export function SkillGaps({ gaps }: { gaps: Dashboard["skill_gaps"] }) {
  const plural = gaps.postings === 1 ? "posting" : "postings";
  return (
    <Card>
      <CardHeader>
        <CardTitle>Most-requested skills you&apos;re missing</CardTitle>
        <CardDescription>
          {gaps.resume_name
            ? `Across ${gaps.postings} ${plural}, not mentioned in “${gaps.resume_name}”`
            : "Compared with your active resume"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        {gaps.resume_name === null ? (
          <p className="text-sm text-muted-foreground">
            <Link href="/resumes" className="underline">Make a resume active</Link> to see which skills it is missing.
          </p>
        ) : gaps.postings === 0 ? (
          <p className="text-sm text-muted-foreground">Add job descriptions to your applications to see which skills they ask for.</p>
        ) : gaps.missing.length === 0 ? (
          <p className="text-sm text-muted-foreground">Your resume mentions every skill your postings ask for.</p>
        ) : (
          // Two columns on wide screens, so ten rows do not make a tall, mostly empty card.
          <dl className="grid gap-x-8 gap-y-3.5 md:grid-cols-2">
            {gaps.missing.map((gap) => (
              <div key={gap.skill}>
                <div className="mb-1 flex justify-between gap-3 text-sm">
                  <dt className="font-medium">{gap.skill}</dt>
                  <dd className="font-mono text-muted-foreground">
                    {gap.postings} of {gaps.postings}
                  </dd>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                  <div className="h-full rounded-full bg-orange-500 dark:bg-orange-400" style={{ width: `${gap.percent}%` }} />
                </div>
              </div>
            ))}
          </dl>
        )}
      </CardContent>
    </Card>
  );
}
