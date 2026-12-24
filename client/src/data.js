import { scaleWave } from '/shared/scaling.js';

const ELEMENTS = ['fire', 'tech', 'ice'];
const MAP = 'wintermaul-v13';

const json = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
};

export async function loadData() {
  const [rules, waves, map, ...elements] = await Promise.all([
    json('/data/rules.json'), json('/data/waves.json'), json(`/data/maps/${MAP}.json`),
    ...ELEMENTS.map((id) => json(`/data/elements/${id}.json`)),
  ]);
  const scaled = waves.map((w) => scaleWave(w, rules));
  const towers = new Map();
  for (const element of elements) {
    element.towers.forEach((tower, i) => towers.set(tower.id, { ...tower, element: element.id, tier: i + 1 }));
  }
  return { rules, waves: scaled, map, elements, towers, wave: (n) => scaled[n - 1] };
}
