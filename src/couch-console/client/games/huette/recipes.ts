import { FOOD, HEAT, isSauce, isSteak, LEVELS, menuOf, PARTS, SOURCE, WISHES, type Dish, type MenuId, type Part, type Wish, type WishId } from './menu.ts';
import { state, type Item } from './sim.ts';

// How everything is cooked, in words. No DOM in here.

export interface Step { part: Part; name: string; how: string }
export interface Recipe { dish: string; steps: Step[]; last: string }

const TOPS: Part[] = ['tomate', 'kaese', 'salami', 'pilze', 'ananas'];
const CUT: Partial<Record<Part, string>> = { brot: 'aufschneiden', kaese: 'reiben', lachs: 'filetieren', eis: 'zerhacken', beere: 'zermatschen', avocado: 'entkernen', roesti: 'raspeln', fladen: 'flach hauen' };

/** What to do with one thing until it lies on the plate. */
function how(p: Part, pizza: boolean) {
  if (p === 'doener') return 'Mit dem Teller an den Spieß und absäbeln';
  if (p === 'scharf') return 'Teller zur roten Soßenflasche bringen';
  if (p === 'wasabi') return 'Teller zum grünen Wasabi-Topf bringen';
  if (p === 'curry') return 'Teller zum Topf mit der Currysoße bringen';
  if (p === 'puder') return 'Teller zur Schüssel mit dem Puderzucker bringen';
  if (p === 'schirm') return 'Glas zum Ständer mit den Schirmchen bringen';
  if (p === 'brause') return 'Mit dem Glas an den Zapfhahn, grünen Knopf halten';
  if (p === 'shake') return 'Auf dem Brett zweimal hochwerfen und fangen';
  if (p === 'kaffee') return `Direkt in die ${HEAT.brew.name}`;
  if (p === 'sahne') return 'Aus der Kiste direkt ins Glas';
  if (p === 'spaetzle' || p === 'fondue') return `Direkt in den ${HEAT.pot.name}, ohne Schneiden`;
  if (p === 'schmarrn') return `Direkt in die ${HEAT.pan.name}, ohne Schneiden`;
  if (p === 'keule') return `Direkt auf den ${HEAT.grill.name}, ohne Schneiden`;
  if (p === 'roesti' || p === 'ruebe' || p === 'fladen') return `Auf dem Brett ${CUT[p] ?? 'schneiden'}, dann ${HEAT[FOOD[p].heat!].name}`;
  if (p === 'nori') return 'Aus der Kiste direkt auf den Teller';
  if (p === 'reis') return `Direkt in den ${HEAT.pot.name}, ohne Schneiden`;
  if (p === 'garnele') return `Auf dem Brett pulen, dann ${HEAT.fry.name}`;
  if (p === 'wurst') return `Direkt auf den ${HEAT.grill.name}, ohne Schneiden`;
  if (p === 'hack') return `Auf dem Brett platt hauen, dann ${HEAT.grill.name}`;
  if (p === 'pommes') return `Kartoffel schneiden, dann ${HEAT.fry.name}`;
  if (p === 'nudeln') return `Direkt in den ${HEAT.pot.name}, ohne Schneiden`;
  if (p === 'teig') return 'Auf dem Brett zweimal hochwerfen und fangen';
  if (p.startsWith('steak')) return `Klopfen, dann ${HEAT.grill.name}, bis „${LEVELS.find((l) => p === `steak-${l.id}`)!.name}“ dransteht`;
  return `Auf dem Brett ${CUT[p] ?? 'schneiden'}${pizza && TOPS.includes(p) ? ', dann auf den rohen Teig' : ''}`;
}
/** For these things on one plate; in the order in which it is done. */
export function recipe(dish: string, parts: readonly Part[], place?: MenuId): Recipe {
  const pizza = parts.includes('teig');
  const rank = (p: Part) => (p === 'teig' ? 0 : isSauce(p) ? 9 : SOURCE(p) && FOOD[SOURCE(p)!].heat ? 1 : 2);
  return {
    dish,
    steps: [...parts].sort((a, b) => rank(a) - rank(b)).map((part) => ({ part, name: PARTS[part], how: how(part, pizza) })),
    last: pizza ? 'Belegt in den Ofen. Wenn „fertig“ dransteht: mit einem Teller holen und in die gelbe Durchreiche.' : place === 'bar' ? 'Alles in ein Glas, dann dem Gast über die Theke schieben.' : place === 'sushi' ? 'Alles auf einen Teller, dann aufs Band.' : 'Alles auf einen Teller, dann in die gelbe Durchreiche.',
  };
}
export const cookbook = (id: MenuId) => menuOf(id).dishes.map((d) => ({ ...recipe(d.name, d.parts.map((p): Part => (p === 'steak' ? 'steak-medium' : p)), id), note: note(d) }));
/** What guests may want to be different. */
const note = (d: Dish) => `${isSteak(d) ? 'Blutig, medium oder durch. ' : ''}Extrawünsche: ${d.wishes.map((w: WishId) => (WISHES[w] as Wish).name).join(', ')}.`;

/** What has to be done next with something: under the knife, or on the heat. */
export function next(i: Item): 'cut' | 'heat' | null {
  if (i.k === 'teller' || i.k === 'dreck') return null;
  const s = state(i);
  return s === 'raw' ? 'cut' : s === 'cut' ? 'heat' : null;
}
/** What it shows on the big screen: every single thing on it. */
export function shows(i: Item): Part[] | ['kartoffel' | 'fleisch' | 'holz'] {
  if (i.k === 'dreck') return [];
  if (i.k === 'teller') return i.on;
  if (state(i) === 'black') return [];
  if (i.k === 'kartoffel') return state(i) === 'done' ? ['pommes'] : ['kartoffel'];
  if (i.k === 'fleisch' || i.k === 'holz') return [i.k];
  return [i.k, ...i.on];
}
