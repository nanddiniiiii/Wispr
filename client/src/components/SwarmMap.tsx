import { useEffect, useRef } from "react";
import L from "leaflet";
import { AREAS, type CallState, type Origin } from "@swarm/shared";
import { STATUS_UI, isLive } from "../lib/status";

interface Props {
  origin?: Origin;
  calls: Record<string, CallState>;
  order: string[];
  highlightId?: string;
  /** Real road route to the highlighted place. */
  route?: [number, number][];
  /** The turn being spoken right now. */
  guidePoint?: [number, number];
  onPick?: (placeId: string) => void;
}

const BANGALORE: L.LatLngExpression = [12.97, 77.6];

/** Live map: you in the middle, a line to every place being called, coloured by status, and the road route to the chosen one. */
export function SwarmMap({ origin, calls, order, highlightId, route, guidePoint, onPick }: Props) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map>();
  const layer = useRef<L.LayerGroup>();
  const lastFitKey = useRef("");

  useEffect(() => {
    if (!el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false }).setView(BANGALORE, 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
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

    const you = origin
      ? L.marker([origin.lat, origin.lng], { icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000 }).bindTooltip(origin.label, {
          direction: "bottom",
        })
      : undefined;

    // Before a search: a few area names for orientation.
    if (!order.length) {
      for (const a of AREAS) {
        L.marker([a.lat, a.lng], {
          icon: L.divIcon({ className: "", html: `<span class="map-label">${a.name}</span>`, iconAnchor: [20, -6] }),
          interactive: false,
        }).addTo(g);
      }
      if (you) {
        you.addTo(g);
        m.flyTo([origin!.lat, origin!.lng], 14, { duration: 0.8 });
      }
      return;
    }

    const pts: L.LatLngTuple[] = origin ? [[origin.lat, origin.lng]] : [];
    for (const id of order) {
      const call = calls[id];
      if (!call) continue;
      const p = call.place;
      const ui = STATUS_UI[call.status];
      const live = isLive(call.status);
      pts.push([p.lat, p.lng]);
      const routed = id === highlightId && route?.length;
      if (origin && !routed) {
        L.polyline(
          [
            [origin.lat, origin.lng],
            [p.lat, p.lng],
          ],
          { color: ui.color, weight: live ? 2.5 : 2, opacity: live ? 0.9 : call.status === "FULL" || call.status === "CANCELLED" ? 0.25 : 0.7, className: live ? "call-line-active" : "" },
        ).addTo(g);
      }
      const big = call.status === "AVAILABLE" || id === highlightId;
      L.circleMarker([p.lat, p.lng], { radius: big ? 10 : 7, color: "#fff", weight: 2, fillColor: ui.color, fillOpacity: 1 })
        .bindTooltip(`${p.name}: ${ui.label}`, { direction: "top" })
        .on("click", () => onPick?.(id))
        .addTo(g);
    }
    if (route?.length) {
      L.polyline(route, { color: "#0b6e6e", weight: 7, opacity: 0.25 }).addTo(g);
      L.polyline(route, { color: "#0b6e6e", weight: 4, opacity: 0.95 }).addTo(g);
    }
    if (guidePoint) {
      L.circleMarker(guidePoint, { radius: 11, color: "#fff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }).addTo(g);
      L.circleMarker(guidePoint, { radius: 20, color: "#2563eb", weight: 2, opacity: 0.5, fill: false, className: "call-line-active" }).addTo(g);
    }
    you?.addTo(g);
    const key = `${origin?.lat}:${order.join(",")}:${route ? highlightId : ""}`;
    if (key !== lastFitKey.current && pts.length > 1) {
      lastFitKey.current = key;
      const bounds = route?.length ? L.latLngBounds(route) : L.latLngBounds(pts);
      m.flyToBounds(bounds, { padding: [36, 36], duration: 0.9, maxZoom: 15 });
    }
  }, [origin, calls, order, highlightId, route, guidePoint, onPick]);

  return <div ref={el} className="h-full w-full" role="img" aria-label="Map of places being called" />;
}
