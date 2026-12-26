import { buildCity, type Plan } from './city.ts';
import { buildHarbour } from './harbour.ts';
import { buildFair } from './fair.ts';
import type { PlaceId } from './villains.ts';

const PLANS: Record<PlaceId, () => Plan> = { broadway: buildCity, harbour: buildHarbour, fair: buildFair };
export const buildPlace = (id: PlaceId) => PLANS[id]();
