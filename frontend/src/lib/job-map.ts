import type { Dashboard } from "@/lib/dashboard";
import type { Status } from "@/lib/board";

export type JobMap = Dashboard["job_map"];
export type MapPoint = JobMap["points"][number];

/** Most hopeful first: a pin shows the best thing happening in that city. Closed outcomes come last. */
const RANK: Status[] = ["offer", "interview", "screen", "applied", "saved", "rejected", "withdrawn"];

/** Pin colors, matching the board's column dots (Tailwind's palette, as hex because Leaflet draws SVG). */
export const STATUS_COLOR: Record<Status, string> = {
  saved: "#a1a1aa", // zinc-400
  applied: "#3b82f6", // blue-500
  screen: "#8b5cf6", // violet-500
  interview: "#f59e0b", // amber-500
  offer: "#10b981", // emerald-500
  rejected: "#ea580c", // orange-600
  withdrawn: "#71717a", // zinc-500
};

export function bestStatus(point: MapPoint): Status {
  const statuses = new Set(point.applications.map((a) => a.status));
  return RANK.find((s) => statuses.has(s)) ?? "saved";
}

/** Pin radius in pixels: bigger for more applications, capped so a busy city doesn't cover its neighbors. */
export function pinRadius(count: number): number {
  return Math.min(6 + 3 * Math.sqrt(count - 1), 16);
}

/** "3 applications in 2 places · 1 not on the map" */
export function summary(map: JobMap): string {
  const placed = map.points.reduce((sum, p) => sum + p.applications.length, 0);
  const parts = [
    `${placed} application${placed === 1 ? "" : "s"} in ${map.points.length} place${map.points.length === 1 ? "" : "s"}`,
  ];
  if (map.unplaced.length) parts.push(`${map.unplaced.length} not on the map`);
  return parts.join(" · ");
}

/** Map styles to choose from on the dashboard card. Grey is the default because pins stand out best on it. */
export const MAP_STYLES = [
  { id: "grey", label: "Grey" },
  { id: "streets", label: "Streets" },
  { id: "satellite", label: "Satellite" },
] as const;
export type MapStyle = (typeof MAP_STYLES)[number]["id"];

export const isMapStyle = (value: unknown): value is MapStyle => MAP_STYLES.some((s) => s.id === value);

