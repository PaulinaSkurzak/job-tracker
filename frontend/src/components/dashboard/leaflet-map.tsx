"use client";

import "leaflet/dist/leaflet.css";

import { latLngBounds } from "leaflet";
import { useTheme } from "next-themes";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";

import { STATUS_LABELS } from "@/lib/board";
import { bestStatus, pinRadius, STATUS_COLOR, type MapPoint } from "@/lib/job-map";

/**
 * The Leaflet map itself. Leaflet needs `window`, so this file is only loaded in the browser
 * (see the dynamic import in job-map-card.tsx).
 *
 * Pins are CircleMarkers (SVG circles) rather than Leaflet's image markers: no icon files to bundle, and the
 * color and size can show status and count.
 *
 * Map style: CARTO's "Positron" (light) and "Dark Matter" (dark) basemaps, plain grey maps built from
 * OpenStreetMap data, so the colored pins stand out instead of competing with terrain and road colors.
 */
const BASEMAP = {
  light: "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png",
  dark: "https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png",
};
const ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>';

export default function LeafletMap({ points, onOpen }: { points: MapPoint[]; onOpen: (id: number) => void }) {
  const bounds = latLngBounds(points.map((p) => [p.latitude, p.longitude]));
  const theme = useTheme().resolvedTheme === "dark" ? "dark" : "light";

  return (
    <MapContainer
      // Start zoomed out to the region (zoom 6 shows roughly New England) so nearby cities have context.
      // Several places: fit them all, but never zoom in closer than that regional view.
      {...(points.length === 1
        ? { center: bounds.getCenter(), zoom: 6 }
        : { bounds, boundsOptions: { padding: [48, 48], maxZoom: 6 } })}
      scrollWheelZoom={false} // scrolling the dashboard shouldn't zoom the map; use the +/- buttons or pinch
      className="job-map h-[28rem] w-full rounded-lg"
    >
      {/* key: Leaflet doesn't swap tile URLs in place, so a theme change remounts the layer. */}
      <TileLayer key={theme} attribution={ATTRIBUTION} url={BASEMAP[theme]} subdomains="abcd" />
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
  );
}
