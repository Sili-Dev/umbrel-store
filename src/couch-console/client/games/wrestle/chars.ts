export type SpecialId = 'zunge' | 'sturm' | 'list' | 'tauchen' | 'pups' | 'dusche' | 'flatter' | 'rutschen';
export interface Char {
  id: string;
  name: string;
  animal: string;
  special: SpecialId;
  specialName: string;
  about: string;
  /** Seconds between two specials. */
  cool: number;
  /** 1 is average. */
  speed: number;
  power: number;
  weight: number;
  /** How the body is built; what makes it an animal is in animals.ts. */
  build: { girth: number; height: number; head: number };
}

// What someone can do comes from the animal.
export const CHARS: Char[] = [
  { id: 'kalle', name: 'Kalle Quak', animal: 'Frosch', special: 'zunge', specialName: 'Zungenschuss', about: 'Seine Zunge schnappt dich und zieht dich heran.', cool: 4, speed: 1.06, power: 1.02, weight: 0.98, build: { girth: 1.02, height: 0.92, head: 1.15 } },
  { id: 'bertha', name: 'Bertha Rumms', animal: 'Nashorn', special: 'sturm', specialName: 'Rammstoß', about: 'Stürmt mit dem Horn voran. Wer im Weg steht, fliegt.', cool: 7, speed: 0.84, power: 1.2, weight: 1.35, build: { girth: 1.42, height: 1, head: 1.05 } },
  { id: 'fiete', name: 'Flitze-Fiete', animal: 'Fuchs', special: 'list', specialName: 'Fuchslist', about: 'Schleicht hinter dich, klaut dein Item und schubst.', cool: 6, speed: 1.22, power: 0.92, weight: 0.88, build: { girth: 0.8, height: 0.96, head: 1 } },
  { id: 'haihold', name: 'Haihold', animal: 'Hai', special: 'tauchen', specialName: 'Haialarm', about: 'Taucht in den Boden ab. Nur die Flosse schaut heraus.', cool: 8, speed: 1.02, power: 1.1, weight: 1.05, build: { girth: 1.1, height: 1.08, head: 1.05 } },
  { id: 'paul', name: 'Pups-Paul', animal: 'Stinktier', special: 'pups', specialName: 'Stinkwolke', about: 'In seiner Wolke läuft jeder verkehrt herum.', cool: 8, speed: 0.98, power: 1, weight: 1, build: { girth: 1.05, height: 0.86, head: 1 } },
  { id: 'moni', name: 'Rüssel-Moni', animal: 'Elefant', special: 'dusche', specialName: 'Wasserstrahl', about: 'Spritzt mit dem Rüssel alle weit weg.', cool: 7, speed: 0.86, power: 1.12, weight: 1.3, build: { girth: 1.34, height: 1.04, head: 1.18 } },
  { id: 'harry', name: 'Hühner-Harry', animal: 'Huhn', special: 'flatter', specialName: 'Notflattern', about: 'Flattert hoch, auch mitten im Absturz.', cool: 5, speed: 1.12, power: 0.9, weight: 0.82, build: { girth: 1.12, height: 0.9, head: 0.86 } },
  { id: 'inge', name: 'Eis-Inge', animal: 'Pinguin', special: 'rutschen', specialName: 'Bauchrutscher', about: 'Rutscht auf dem Bauch und legt alle flach.', cool: 6, speed: 0.96, power: 1.04, weight: 1.1, build: { girth: 1.2, height: 0.9, head: 1.02 } },
];

/** For the list on the phones. */
export const COMBOS: [string[], string, string][] = [
  [['Schlag', 'Schlag', 'Schlag'], 'Kinnhaken', 'haut den Gegner in die Luft'],
  [['Schlag', 'Schlag', 'Greifen'], 'Suplex', 'wirft ihn über dich nach hinten'],
  [['Schlag', 'Schlag', 'Springen'], 'Salto-Kick', 'tritt ihn weit weg'],
  [['Springen', 'Schlag'], 'Ellbogen-Bombe', 'trifft alle, wo du landest'],
  [['Springen', 'Greifen'], 'Flugangriff', 'reißt ihn von den Beinen'],
  [['Greifen', 'Schlag'], 'Kopfnuss', 'macht den Festgehaltenen mürbe'],
  [['Greifen', 'Greifen'], 'Wurf', 'wirft ihn dorthin, wohin du schaust'],
  [['Greifen', 'Springen'], 'Rammbock', 'rammt ihn in den Boden'],
];
