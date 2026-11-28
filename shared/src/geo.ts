const R = 6371; // km

/** Straight-line distance in km. */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Rough road distance: straight line x 1.4, rounded to 0.5 km, at least 0.5 km. */
export function roadKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const km = haversineKm(lat1, lng1, lat2, lng2) * 1.4;
  return Math.max(0.5, Math.round(km * 2) / 2);
}

/** ETA in minutes at ~20 km/h city speed, minimum 5. */
export function etaMinutes(km: number): number {
  return Math.max(5, Math.round((km / 20) * 60));
}
