"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";

import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { STATUS_LABELS, STATUSES } from "@/lib/board";
import { isMapColors, MAP_COLORS, STATUS_COLOR, summary, swatch, type JobMap, type MapColors } from "@/lib/job-map";

// The chosen colors are a per-browser preference, kept in localStorage. useSyncExternalStore is React's way to read
// an outside store: the server render (no localStorage) uses "grey", and the browser then shows the saved colors.
// Storage can be unavailable (private windows, blocked site data), so `memory` keeps the choice for this visit.
const COLORS_KEY = "job-map-colors";
const listeners = new Set<() => void>();
let memory: MapColors | null = null;

function readColors(): MapColors {
  try {
    const saved = localStorage.getItem(COLORS_KEY);
    if (isMapColors(saved)) return saved;
  } catch {}
  return memory ?? "grey";
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange); // another tab changed it
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

function useMapColors(): [MapColors, (colors: MapColors) => void] {
  const colors = useSyncExternalStore(subscribe, readColors, () => "grey" as const);
  function choose(next: MapColors) {
    memory = next;
    try {
      localStorage.setItem(COLORS_KEY, next);
    } catch {}
    listeners.forEach((notify) => notify());
  }
  return [colors, choose];
}

// Leaflet touches `window` as soon as it is imported, so it must not run during the server render.
const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[28rem] w-full rounded-lg" />,
});

export function JobMapCard({ map, onOpen }: { map: JobMap; onOpen: (id: number) => void }) {
  const [colors, setColors] = useMapColors();

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where you&apos;ve applied</CardTitle>
        <CardDescription>{summary(map)}</CardDescription>
        {map.points.length > 0 && (
          <CardAction>
            <Select value={colors} onValueChange={(value) => isMapColors(value) && setColors(value)}>
              <SelectTrigger size="sm" aria-label="Map colors" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {MAP_COLORS.map((c) => {
                  const [land, water] = swatch(c.id);
                  return (
                    <SelectItem key={c.id} value={c.id}>
                      {/* Half land, half water: a preview of the scheme. */}
                      <span
                        aria-hidden="true"
                        className="size-3.5 rounded-full border"
                        style={{ background: `linear-gradient(135deg, ${land} 50%, ${water} 50%)` }}
                      />
                      {c.label}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {map.points.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add a location such as &ldquo;Boston, MA&rdquo; to an application to see it on the map.
          </p>
        ) : (
          <>
            <LeafletMap points={map.points} colors={colors} onOpen={onOpen} />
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
