"use client";

import "leaflet/dist/leaflet.css";

import { latLngBounds } from "leaflet";
import { useTheme } from "next-themes";
import { CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";

import { STATUS_LABELS } from "@/lib/board";
import { bestStatus, pinRadius, STATUS_COLOR, type MapPoint, type MapStyle } from "@/lib/job-map";

/**
 * The Leaflet map itself. Leaflet needs `window`, so this file is only loaded in the browser
 * (see the dynamic import in job-map-card.tsx).
 *
 * Pins are CircleMarkers (SVG circles) rather than Leaflet's image markers: no icon files to bundle, and the
 * color and size can show status and count.
 *
 * Map tiles come from Esri's public basemaps, which need no API key. Each style is a base layer, plus a
 * transparent layer of place names on top where the base has none:
 * - Grey (default): "Light/Dark Gray Canvas", following the app theme, so the colored pins stand out.
 * - Streets: the regular colored road map.
 * - Satellite: aerial imagery with place names.
 */
const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
const tiles = (service: string) => `${ESRI}/${service}/MapServer/tile/{z}/{y}/{x}`;

function layersFor(style: MapStyle, theme: "light" | "dark"): { base: string; labels?: string } {
  if (style === "streets") return { base: tiles("World_Street_Map") };
  if (style === "satellite") return { base: tiles("World_Imagery"), labels: tiles("Reference/World_Boundaries_and_Places") };
  return theme === "dark"
    ? { base: tiles("Canvas/World_Dark_Gray_Base"), labels: tiles("Canvas/World_Dark_Gray_Reference") }
    : { base: tiles("Canvas/World_Light_Gray_Base"), labels: tiles("Canvas/World_Light_Gray_Reference") };
}

const ATTRIBUTION = "Tiles &copy; Esri &mdash; Esri, HERE, Garmin, Maxar, &copy; OpenStreetMap contributors";

export default function LeafletMap({
  points,
  mapStyle,
  onOpen,
}: {
  points: MapPoint[];
  mapStyle: MapStyle;
  onOpen: (id: number) => void;
}) {
  const bounds = latLngBounds(points.map((p) => [p.latitude, p.longitude]));
  const theme = useTheme().resolvedTheme === "dark" ? "dark" : "light";
  const layers = layersFor(mapStyle, theme);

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
      {/* key = the URL: Leaflet doesn't swap tile URLs in place, so a style or theme change remounts the layer. */}
      <TileLayer key={layers.base} attribution={ATTRIBUTION} url={layers.base} maxZoom={16} />
      {layers.labels && <TileLayer key={layers.labels} url={layers.labels} maxZoom={16} />}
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
