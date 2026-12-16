/** Party reserves can be managed in Beacon Town or beside a campfire. */
export function canManagePartyRoster(
  zoneId: string,
  position: { x: number; z: number },
  campfires: readonly { x: number; z: number }[],
): boolean {
  const inTown = zoneId === "r1_sunmeadow" && position.z < -21.5 && Math.abs(position.x) < 33;
  return inTown || campfires.some((camp) => Math.hypot(position.x - camp.x, position.z - camp.z) < 3.3);
}
