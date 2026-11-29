import { useEffect, useRef } from "react";
import L from "leaflet";
import { HOSPITALS, SEARCH_RADIUS_KM, type CallState, type Origin, type SwarmSummary } from "@swarm/shared";
import { STATUS_COLOR, isLive } from "../lib/status";

interface Props {
  origin?: Origin;
  calls: Record<string, CallState>;
  order: string[];
  summary?: SwarmSummary;
  wide: boolean;
  highlightId?: string;
  /** Road route to the highlighted hospital. */
  route?: [number, number][];
  label: string;
  onPick?: (placeId: string) => void;
}

const BANGALORE: L.LatLngExpression = [12.95, 77.66];

/** One geometry: every pin carries its chart row's number and status colour; a line runs from you to every hospital being called. */
export function SwarmMap({ origin, calls, order, summary, wide, highlightId, route, label, onPick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const layer = useRef<L.LayerGroup>();
  const lastFitKey = useRef("");

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView(BANGALORE, 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
      className: "muted-tiles",
    }).addTo(m);
    L.control.zoom({ position: "bottomright" }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = undefined;
    };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    if (!m || !g) return;
    g.clearLayers();

    // The row number a pin shows: rank 1-3 after the summary, else nearest-first order.
    const rank = new Map<string, number>();
    summary?.options.forEach((o, i) => rank.set(o.placeId, i + 1));
    const ids = order.length ? order : HOSPITALS.map((h) => h.id);
    const pts: L.LatLngTuple[] = origin ? [[origin.lat, origin.lng]] : [];

    if (origin && !wide) {
      L.circle([origin.lat, origin.lng], { radius: SEARCH_RADIUS_KM * 1000, color: "#1f2b4d", weight: 1.2, opacity: 0.45, dashArray: "4 6", fill: true, fillOpacity: 0.03, interactive: false }).addTo(g);
    }

    ids.forEach((id, i) => {
      const call = calls[id];
      const place = call?.place ?? HOSPITALS.find((h) => h.id === id)!;
      const status = call?.status ?? "QUEUED";
      const color = order.length ? STATUS_COLOR[status] : "#5a6484";
      const live = isLive(status);
      if (order.length) pts.push([place.lat, place.lng]);
      const routed = id === highlightId && route?.length;
      if (origin && call && !routed) {
        L.polyline(
          [
            [origin.lat, origin.lng],
            [place.lat, place.lng],
          ],
          { color, weight: live ? 2.5 : 2, opacity: live ? 0.9 : status === "FULL" || status === "CANCELLED" ? 0.3 : 0.75, className: live ? "call-line-active" : "" },
        ).addTo(g);
      }
      const n = rank.get(id) ?? i + 1;
      const big = status === "AVAILABLE" || id === highlightId || rank.has(id);
      L.marker([place.lat, place.lng], {
        icon: L.divIcon({ className: "", html: `<div class="pin${big ? " big" : ""}" style="background:${color}">${n}</div>`, iconSize: big ? [32, 32] : [26, 26], iconAnchor: big ? [16, 16] : [13, 13] }),
        keyboard: false,
        zIndexOffset: big ? 500 : 0,
      })
        .bindTooltip(`${n}. ${place.name}, ${place.area}`, { direction: "top", offset: [0, -12] })
        .on("click", () => onPick?.(id))
        .addTo(g);
    });

    if (route?.length) {
      L.polyline(route, { color: "#f7941d", weight: 8, opacity: 0.35 }).addTo(g);
      L.polyline(route, { color: "#1f2b4d", weight: 4, opacity: 0.95 }).addTo(g);
    }
    if (origin) {
      L.marker([origin.lat, origin.lng], { icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000, keyboard: false })
        .bindTooltip(origin.label, { direction: "bottom" })
        .addTo(g);
    }

    const key = `${origin?.lat}:${origin?.lng}:${order.join(",")}:${route ? highlightId : ""}:${wide}`;
    if (key !== lastFitKey.current) {
      lastFitKey.current = key;
      if (route?.length) m.flyToBounds(L.latLngBounds(route), { padding: [36, 36], duration: 0.9, maxZoom: 15 });
      else if (pts.length > 1) m.flyToBounds(L.latLngBounds(pts), { padding: [40, 40], duration: 0.9, maxZoom: 14 });
      else if (origin) m.flyTo([origin.lat, origin.lng], 12, { duration: 0.8 });
    }
  }, [origin, calls, order, summary, wide, highlightId, route, onPick]);

  return <div ref={el} className="h-full w-full" role="img" aria-label={label} />;
}
