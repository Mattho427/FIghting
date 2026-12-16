import type { StyleDef } from './types';

export type WeightClassId = 'light' | 'middle' | 'heavy';

export interface WeightClass {
  id: WeightClassId;
  name: string;
  kg: number;
  /** Körperbau im Bild: schmal (−) bis breit (+). */
  build: number;
}

export const WEIGHT_CLASSES: WeightClass[] = [
  { id: 'light', name: 'LEICHT', kg: 65, build: -0.7 },
  { id: 'middle', name: 'MITTEL', kg: 75, build: 0 },
  { id: 'heavy', name: 'SCHWER', kg: 88, build: 1 },
];

export const WEIGHT_CLASS_ORDER: WeightClassId[] = WEIGHT_CLASSES.map((c) => c.id);

export function weightClass(id: WeightClassId): WeightClass {
  return WEIGHT_CLASSES.find((c) => c.id === id)!;
}

/** Ab hier rechnen Tempo und Luft mit dem Gewicht. */
export const BASE_KG = 75;
/** Gewichtsvorteil auf die Schlagkraft je kg, höchstens ±CLASS_EDGE_MAX. */
export const CLASS_EDGE_PER_KG = 0.008;
export const CLASS_EDGE_MAX = 0.15;
/** Je kg über 75: Aktionen dauern länger, Luft kommt langsamer zurück. */
export const SLOW_PER_KG = 0.003;
export const AIR_PER_KG = 0.006;

/** Stil in einer Gewichtsklasse, wahlweise als Kämpferin (das Original bleibt unverändert). */
export function classed(style: StyleDef, cls: WeightClassId, female = false): StyleDef {
  const c = weightClass(cls);
  const outfit = { ...style.outfit, build: c.build };
  if (female) outfit.body = 'f';
  else delete outfit.body;
  return { ...style, weightKg: c.kg, outfit };
}

/** Gewichtsvorteil zwischen zwei Kämpfern mit Klasse (sonst null). */
export function classEdge(a: StyleDef, b: StyleDef): number | null {
  if (a.weightKg === undefined || b.weightKg === undefined) return null;
  return Math.max(-CLASS_EDGE_MAX, Math.min(CLASS_EDGE_MAX, (a.weightKg - b.weightKg) * CLASS_EDGE_PER_KG));
}

/** Wahl auf dem Auswahlbildschirm: Klasse und Kämpfer/Kämpferin. */
export interface BodyChoice {
  cls: WeightClassId;
  female: boolean;
}

export const DEFAULT_BODY: BodyChoice = { cls: 'middle', female: false };

export function withBody(style: StyleDef, b: BodyChoice = DEFAULT_BODY): StyleDef {
  return classed(style, b.cls, b.female);
}
