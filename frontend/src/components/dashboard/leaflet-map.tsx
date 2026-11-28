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
 * Map style: Esri's "Light Gray Canvas" and "Dark Gray Canvas", plain grey maps that need no API key, so the
 * colored pins stand out instead of competing with terrain and road colors. Each is two layers: the grey base,
 * and a transparent layer of place names on top of it.
 */
const CANVAS = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas";
const BASEMAP = {
  light: {
    base: `${CANVAS}/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${CANVAS}/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
  },
  dark: {
    base: `${CANVAS}/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}`,
    labels: `${CANVAS}/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}`,
  },
};
const ATTRIBUTION = "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors";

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
      <TileLayer key={`${theme}-base`} attribution={ATTRIBUTION} url={BASEMAP[theme].base} maxZoom={16} />
      <TileLayer key={`${theme}-labels`} url={BASEMAP[theme].labels} maxZoom={16} />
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
