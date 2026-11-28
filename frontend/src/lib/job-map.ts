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

/**
 * Map color schemes. The base map is Esri's plain grey canvas; a color scheme recolors it as a "duotone":
 * every pixel's brightness picks a color from a gradient, so water, land and labels each get their own color
 * while the map's detail stays intact. Colors are [labels, water, land]; Grey leaves the map as it is.
 */
type Trio = readonly [labels: string, water: string, land: string];
export const MAP_COLORS = [
  { id: "grey", label: "Grey", light: null, dark: null },
  { id: "ocean", label: "Ocean", light: ["#33475b", "#b5d6ea", "#f7f5ef"], dark: ["#c9d8e6", "#16283a", "#2b3038"] },
  { id: "mint", label: "Mint", light: ["#2d4a42", "#bde2d3", "#f4f8f2"], dark: ["#c8e0d6", "#12302a", "#2a322f"] },
  { id: "lavender", label: "Lavender", light: ["#463f63", "#cfc8ee", "#f8f6fc"], dark: ["#d6d0ee", "#221e3c", "#2e2c37"] },
  { id: "sand", label: "Sand", light: ["#56462f", "#c3d9df", "#f3e9d6"], dark: ["#e2d6c2", "#1c2c31", "#35312b"] },
  { id: "rose", label: "Rose", light: ["#5a3d4a", "#d9cbe4", "#fbf1f1"], dark: ["#ead3db", "#2a2138", "#362e33"] },
] as const satisfies readonly { id: string; label: string; light: Trio | null; dark: Trio | null }[];
export type MapColors = (typeof MAP_COLORS)[number]["id"];

export const isMapColors = (value: unknown): value is MapColors => MAP_COLORS.some((c) => c.id === value);

/**
 * Brightness levels of the grey canvas, measured from its tiles (0 = black, 1 = white). Light canvas: labels are
 * dark, water 208/255, land 239/255. Dark canvas: water 35/255, land 65/255, labels light. Between the levels,
 * colors blend, which keeps borders and anti-aliased text smooth.
 */
function gradientStops(trio: Trio, theme: "light" | "dark"): [number, string][] {
  const [labels, water, land] = trio;
  return theme === "light"
    ? [[0, labels], [0.55, labels], [208 / 255, water], [239 / 255, land], [1, land]]
    : [[0, water], [35 / 255, water], [65 / 255, land], [0.45, land], [0.72, labels], [1, labels]];
}

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/**
 * The gradient as SVG feComponentTransfer tables: for each of red, green and blue, `steps` evenly spaced output
 * values over input brightness 0..1. Returns null for Grey (no recoloring).
 */
export function duotoneTables(colors: MapColors, theme: "light" | "dark", steps = 65): [string, string, string] | null {
  const trio = MAP_COLORS.find((c) => c.id === colors)?.[theme];
  if (!trio) return null;
  const stops = gradientStops(trio, theme);
  const tables = [0, 1, 2].map((channel) =>
    Array.from({ length: steps }, (_, i) => {
      const x = i / (steps - 1);
      const after = stops.findIndex(([at]) => at >= x);
      const [x1, c1] = stops[Math.max(after, 1) - 1];
      const [x2, c2] = stops[Math.max(after, 1)];
      const t = x2 === x1 ? 0 : (x - x1) / (x2 - x1);
      const value = channels(c1)[channel] + t * (channels(c2)[channel] - channels(c1)[channel]);
      return value.toFixed(3);
    }).join(" "),
  );
  return tables as [string, string, string];
}

/** A swatch for the picker: the land and water colors of the light version (Grey shows the canvas greys). */
export function swatch(colors: MapColors): [land: string, water: string] {
  const trio = MAP_COLORS.find((c) => c.id === colors)?.light;
  return trio ? [trio[2], trio[1]] : ["#efefef", "#d0d0d0"];
}
