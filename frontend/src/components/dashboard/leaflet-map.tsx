"use client";

import "leaflet/dist/leaflet.css";

import { latLngBounds } from "leaflet";
import { useTheme } from "next-themes";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";

import { STATUS_LABELS } from "@/lib/board";
import { bestStatus, duotoneTables, pinRadius, STATUS_COLOR, type MapColors, type MapPoint } from "@/lib/job-map";

/**
 * The Leaflet map itself. Leaflet needs `window`, so this file is only loaded in the browser
 * (see the dynamic import in job-map-card.tsx).
 *
 * Pins are CircleMarkers (SVG circles) rather than Leaflet's image markers: no icon files to bundle, and the
 * color and size can show status and count.
 *
 * Map tiles: Esri's "Light/Dark Gray Canvas" (no API key), following the app theme: a plain grey base plus a
 * transparent layer of place names. The chosen color scheme recolors both through an SVG filter (see
 * duotoneTables in lib/job-map.ts); the pins sit in a separate layer, so they keep their status colors.
 */
const CANVAS = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const tiles = (service: string) => `${CANVAS}/${service}/MapServer/tile/{z}/{y}/{x}`;
const LAYERS = {
  light: { base: tiles("World_Light_Gray_Base"), labels: tiles("World_Light_Gray_Reference") },
  dark: { base: tiles("World_Dark_Gray_Base"), labels: tiles("World_Dark_Gray_Reference") },
};
const ATTRIBUTION = "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors";
const FILTER_ID = "job-map-colors";

/**
 * The recoloring filter: first turn each pixel into its brightness (grey), then look that brightness up in one
 * table per color channel. color-interpolation-filters="sRGB" makes the math match the measured tile colors.
 */
function DuotoneFilter({ tables }: { tables: [string, string, string] }) {
  const [r, g, b] = tables;
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <filter id={FILTER_ID} colorInterpolationFilters="sRGB">
        <feColorMatrix
          type="matrix"
          values="0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0.2126 0.7152 0.0722 0 0  0 0 0 1 0"
        />
        <feComponentTransfer>
          <feFuncR type="table" tableValues={r} />
          <feFuncG type="table" tableValues={g} />
          <feFuncB type="table" tableValues={b} />
        </feComponentTransfer>
      </filter>
    </svg>
  );
}

export default function LeafletMap({
  points,
  colors,
  onOpen,
}: {
  points: MapPoint[];
  colors: MapColors;
  onOpen: (id: number) => void;
}) {
  const bounds = latLngBounds(points.map((p) => [p.latitude, p.longitude]));
  const theme = useTheme().resolvedTheme === "dark" ? "dark" : "light";
  const layers = LAYERS[theme];
  const tables = duotoneTables(colors, theme);

  return (
    // The filter is applied through a CSS variable on this wrapper (see .job-map in globals.css), because
    // Leaflet only reads MapContainer's props once, when the map is created.
    <div className="relative" style={{ "--job-map-filter": tables ? `url(#${FILTER_ID})` : "none" } as React.CSSProperties}>
      {tables && <DuotoneFilter key={`${colors}-${theme}`} tables={tables} />}
    <MapContainer
      // Start zoomed out to the region (zoom 6 shows roughly New England) so nearby cities have context.
      // Several places: fit them all, but never zoom in closer than that regional view.
      {...(points.length === 1
        ? { center: bounds.getCenter(), zoom: 6 }
        : { bounds, boundsOptions: { padding: [48, 48], maxZoom: 6 } })}
      scrollWheelZoom={false} // scrolling the dashboard shouldn't zoom the map; use the +/- buttons or pinch
      className="job-map h-[28rem] w-full rounded-lg"
    >
      {/* key = the URL: Leaflet doesn't swap tile URLs in place, so a theme change remounts the layers. */}
      <TileLayer key={layers.base} attribution={ATTRIBUTION} url={layers.base} maxZoom={16} />
      <TileLayer key={layers.labels} url={layers.labels} maxZoom={16} />
      {points.map((point) => {
        const status = bestStatus(point);
        return (
          <CircleMarker
            key={`${point.latitude},${point.longitude}`}
            center={[point.latitude, point.longitude]}
            radius={pinRadius(point.applications.length)}
            pathOptions={{ color: "#fff", weight: 2, fillColor: STATUS_COLOR[status], fillOpacity: 0.9 }}
          >
            <Popup>
              <p className="!m-0 mb-1 font-medium">{point.location}</p>
              <ul className="!m-0 flex list-none flex-col gap-0.5 !p-0">
                {point.applications.map((a) => (
                  <li key={a.id}>
                    <button className="text-left underline-offset-2 hover:underline" onClick={() => onOpen(a.id)}>
                      {a.role_title} · {a.company_name}{" "}
                      <span className="text-muted-foreground">({STATUS_LABELS[a.status]})</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Popup>
          </CircleMarker>
        );
      })}
    </MapContainer>
    </div>
  );
}
