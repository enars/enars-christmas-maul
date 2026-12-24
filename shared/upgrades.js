/** The next tower in the same element, or null at the top. `towers` is an element's list, cheapest first. */
export function nextTower(towers, id) {
  const i = towers.findIndex((t) => t.id === id);
  return i === -1 ? null : towers[i + 1] ?? null;
}

/** Same net price as the original's sell and rebuild. */
export const upgradeCost = (from, to) => to.gold - from.sell;
