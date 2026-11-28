import { useEffect, useRef } from "react";
import L from "leaflet";
import { AREAS, HOSPITALS, areaById, hospitalById, type CallState } from "@swarm/shared";
import { STATUS_UI, isLive } from "../lib/status";

interface Props {
  areaId?: string;
  calls: Record<string, CallState>;
  order: string[];
  highlightId?: string;
  onPick?: (hospitalId: string) => void;
}

const BANGALORE: L.LatLngExpression = [12.955, 77.66];

/** Live map: you in the middle, a line to every hospital being called, coloured by status. */
export function SwarmMap({ areaId, calls, order, highlightId, onPick }: Props) {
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
    // Keep tiles filling the box when the layout changes size.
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
    const area = areaId ? areaById(areaId) : undefined;

    // Idle: show every hospital faintly.
    if (!order.length) {
      for (const h of HOSPITALS) {
        L.circleMarker([h.lat, h.lng], { radius: 5, color: "#94a3b8", weight: 1, fillColor: "#cbd5e1", fillOpacity: 0.9 })
          .bindTooltip(h.name)
          .addTo(g);
      }
      for (const a of AREAS) {
        L.marker([a.lat, a.lng], {
          icon: L.divIcon({ className: "", html: `<span style="font:600 11px Inter;color:#4a5568;white-space:nowrap;text-shadow:0 0 3px #fff">${a.name}</span>`, iconAnchor: [20, -6] }),
          interactive: false,
        }).addTo(g);
      }
      if (area) m.flyTo([area.lat, area.lng], 12, { duration: 0.8 });
      return;
    }

    const pts: L.LatLngExpression[] = [];
    if (area) pts.push([area.lat, area.lng]);
    for (const id of order) {
      const h = hospitalById(id)!;
      const call = calls[id];
      const ui = STATUS_UI[call?.status ?? "QUEUED"];
      const live = call && isLive(call.status);
      pts.push([h.lat, h.lng]);
      if (area) {
        L.polyline(
          [
            [area.lat, area.lng],
            [h.lat, h.lng],
          ],
          { color: ui.color, weight: live ? 2.5 : 2, opacity: live ? 0.9 : call?.status === "FULL" || call?.status === "CANCELLED" ? 0.25 : 0.7, className: live ? "call-line-active" : "" },
        ).addTo(g);
      }
      const big = call?.status === "AVAILABLE" || id === highlightId;
      L.circleMarker([h.lat, h.lng], { radius: big ? 10 : 7, color: "#fff", weight: 2, fillColor: ui.color, fillOpacity: 1 })
        .bindTooltip(`${h.name}: ${ui.label}`, { direction: "top" })
        .on("click", () => onPick?.(id))
        .addTo(g);
    }
    if (area) {
      L.marker([area.lat, area.lng], { icon: L.divIcon({ className: "", html: '<div class="you-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) })
        .bindTooltip("You", { direction: "bottom" })
        .addTo(g);
    }
    const key = `${areaId}:${order.join(",")}`;
    if (key !== lastFitKey.current && pts.length > 1) {
      lastFitKey.current = key;
      m.flyToBounds(L.latLngBounds(pts as L.LatLngTuple[]), { padding: [36, 36], duration: 0.9, maxZoom: 13 });
    }
  }, [areaId, calls, order, highlightId, onPick]);

  return <div ref={el} className="h-full w-full" role="img" aria-label="Map of hospitals being called" />;
}
