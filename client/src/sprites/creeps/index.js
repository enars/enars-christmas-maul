import { barbarian, crystalMage, defaultCreep, engineer, frostLieutenant, iceTroll, nightRanger, scout, stalker, totemCarrier, walkingCorpse, waterRunner } from './humanoids.js';
import { beasts } from './beasts.js';
import { dragons } from './dragons.js';
import { golems } from './golems.js';
import { spirits } from './spirits.js';
import { vehicles } from './vehicles.js';

export const creeps = {
  default: defaultCreep,
  scout, engineer, 'night-ranger': nightRanger, barbarian, stalker, 'water-runner': waterRunner, 'ice-troll': iceTroll,
  'walking-corpse': walkingCorpse, 'frost-lieutenant': frostLieutenant, 'totem-carrier': totemCarrier, 'crystal-mage': crystalMage,
  ...beasts, ...golems, ...vehicles, ...spirits, ...dragons,
};
