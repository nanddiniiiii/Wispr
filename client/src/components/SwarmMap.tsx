import { useEffect, useRef } from "react";
import L from "leaflet";
import { type CallState, type Origin, type SwarmSummary } from "@swarm/shared";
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
  /** The turn being spoken right now. */
  guidePoint?: [number, number];
  label: string;
  onPick?: (placeId: string) => void;
}

const BANGALORE: L.LatLngExpression = [12.95, 77.66];

/** One geometry: every pin carries its chart row's number and status colour; a line runs from you to every hospital being called. */
export function SwarmMap({ origin, calls, order, summary, wide, highlightId, route, guidePoint, label, onPick }: Props) {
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
    const ro = new ResizeObserver(() => {
      m.invalidateSize();
      // Shown after being hidden: re-frame the calls now that the map has a size.
      lastFitKey.current = "";
    });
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
    const ids = order;
    const pts: L.LatLngTuple[] = origin ? [[origin.lat, origin.lng]] : [];

    if (origin && !wide) {
      // The circle the search covered: out to the farthest place called (straight-line).
      const far = Math.max(1, ...ids.map((id) => calls[id]).filter(Boolean).map((c) => L.latLng(origin.lat, origin.lng).distanceTo([c!.place.lat, c!.place.lng]) / 1000));
      if (ids.length) L.circle([origin.lat, origin.lng], { radius: far * 1000 * 1.08, color: "#1b1a16", weight: 1.2, opacity: 0.45, dashArray: "4 6", fill: true, fillOpacity: 0.03, interactive: false }).addTo(g);
    }

    ids.forEach((id, i) => {
      const call = calls[id];
      const place = call?.place;
      if (!place) return;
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
      L.polyline(route, { color: "#c2410c", weight: 8, opacity: 0.35 }).addTo(g);
      L.polyline(route, { color: "#1b1a16", weight: 4, opacity: 0.95 }).addTo(g);
    }
    if (guidePoint) {
      L.circleMarker(guidePoint, { radius: 11, color: "#fff", weight: 3, fillColor: "#c2410c", fillOpacity: 1 }).addTo(g);
      L.circleMarker(guidePoint, { radius: 20, color: "#c2410c", weight: 2, opacity: 0.6, fill: false, className: "call-line-active" }).addTo(g);
    }
    if (origin) {
      L.marker([origin.lat, origin.lng], { icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000, keyboard: false })
        .bindTooltip(origin.label, { direction: "bottom" })
        .addTo(g);
    }

    const key = `${origin?.lat}:${origin?.lng}:${order.join(",")}:${route ? highlightId : ""}:${wide}`;
    if (key !== lastFitKey.current) {
      lastFitKey.current = key;
      // The map may have just become visible (it's hidden on phones before a search): measure it first.
      // An animated fly needs a real size; with none yet, jump without animation, and never let a camera
      // move take the page down.
      m.invalidateSize();
      const size = m.getSize();
      const animate = size.x > 0 && size.y > 0;
      try {
        if (route?.length) m.flyToBounds(L.latLngBounds(route), { padding: [36, 36], duration: 0.9, maxZoom: 15, animate });
        else if (pts.length > 1) (animate ? m.flyToBounds.bind(m) : m.fitBounds.bind(m))(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 14, ...(animate ? { duration: 0.9 } : {}) });
        else if (origin) m.setView([origin.lat, origin.lng], 12, { animate });
      } catch {
        lastFitKey.current = ""; // try again on the next update, once the map has a size
      }
    }
  }, [origin, calls, order, summary, wide, highlightId, route, guidePoint, onPick]);

  return <div ref={el} className="h-full w-full" role="img" aria-label={label} />;
}
