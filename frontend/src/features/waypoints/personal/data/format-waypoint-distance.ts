/** One decimal kilometre label used by Personal Waypoint rows. */
export function formatWaypointDistance(meters: number): string {
  return `${(Math.max(0, meters) / 1000).toFixed(1)} km`
}
