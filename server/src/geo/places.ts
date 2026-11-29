/**
 * Which hospitals to call: every one of the eight fictional hospitals within 10 km of the search point
 * (distance estimated from map coordinates), nearest first. "Search a bigger area" calls all eight.
 */
import { HOSPITALS, SEARCH_RADIUS_KM, distanceKm, etaMinutes, type Origin, type Place } from "@swarm/shared";

export interface PlannedCall {
  place: Place;
  distanceKm: number;
  etaMin: number;
}

export function planCalls(origin: Origin, wide = false): PlannedCall[] {
  return HOSPITALS.map((place) => {
    const km = distanceKm(origin.lat, origin.lng, place.lat, place.lng);
    return { place, distanceKm: km, etaMin: etaMinutes(km) };
  })
    .filter((c) => wide || c.distanceKm <= SEARCH_RADIUS_KM)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}
