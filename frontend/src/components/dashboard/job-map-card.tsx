"use client";

import dynamic from "next/dynamic";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS_LABELS, STATUSES } from "@/lib/board";
import { STATUS_COLOR, summary, type JobMap } from "@/lib/job-map";

// Leaflet touches `window` as soon as it is imported, so it must not run during the server render.
const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[28rem] w-full rounded-lg" />,
});

export function JobMapCard({ map, onOpen }: { map: JobMap; onOpen: (id: number) => void }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Where you&apos;ve applied</CardTitle>
        <CardDescription>{summary(map)}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {map.points.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a location such as &ldquo;Boston, MA&rdquo; to an application to see it on the map.
          </p>
        ) : (
          <>
            <LeafletMap points={map.points} onOpen={onOpen} />
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Pin colors">
              {STATUSES.map((status) => (
                <li key={status} className="flex items-center gap-1.5">
                  <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: STATUS_COLOR[status] }} />
                  {STATUS_LABELS[status]}
                </li>
              ))}
            </ul>
          </>
        )}
        {map.unplaced.length > 0 && (
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Not on the map: </span>
            {map.unplaced.map((a, i) => (
              <span key={a.id}>
                {i > 0 && ", "}
                <button className="underline-offset-2 hover:underline" onClick={() => onOpen(a.id)}>
                  {a.role_title} · {a.company_name}
                </button>{" "}
                ({a.location || "no location"})
              </span>
            ))}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
