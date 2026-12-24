import { readFileSync, readdirSync } from 'node:fs';

const DATA = new URL('../data/', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, DATA)));

export const loadGameData = () => ({
  map: read('maps/wintermaul-v13.json'),
  waves: read('waves.json'),
  rules: read('rules.json'),
  elements: Object.fromEntries(
    readdirSync(new URL('elements/', DATA)).filter((f) => f.endsWith('.json')).sort()
      .map((f) => read(`elements/${f}`)).map((e) => [e.id, e]),
  ),
});
