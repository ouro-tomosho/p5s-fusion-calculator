import demonData from '../data/demon-data.json';
import partyData from '../data/party-data.json';
import specialRecipes from '../data/special-recipes.json';
import type { Persona, PersonaKind } from './types';

interface RawPersona {
  race: string;
  lvl: number;
  stats: number[];
}

export interface Compendium {
  readonly personas: ReadonlyMap<string, Persona>;
  readonly byArcana: ReadonlyMap<string, readonly Persona[]>;
  readonly pool: readonly Persona[];
}

const ELIGIBLE_KINDS: readonly PersonaKind[] = ['normal', 'special'];

export function isEligible(persona: Persona): boolean {
  return ELIGIBLE_KINDS.includes(persona.kind);
}

export function isEligibleName(compendium: Compendium, name: string): boolean {
  const persona = compendium.personas.get(name);
  return persona !== undefined && isEligible(persona);
}

function priceOf(raw: RawPersona): number {
  const total = raw.stats.reduce((acc, stat) => acc + stat, 0);
  return total * total + 2000;
}

export function buildCompendium(): Compendium {
  const specialNames = new Set(Object.keys(specialRecipes));
  const personas = new Map<string, Persona>();

  const rawDemons = demonData as unknown as Record<string, RawPersona>;
  for (const [name, raw] of Object.entries(rawDemons)) {
    const kind: PersonaKind =
      raw.race === 'Treasure' ? 'treasure' : specialNames.has(name) ? 'special' : 'normal';
    personas.set(name, {
      name,
      arcana: raw.race,
      level: raw.lvl,
      price: priceOf(raw),
      kind,
    });
  }

  const rawParty = partyData as unknown as Record<string, RawPersona>;
  for (const [name, raw] of Object.entries(rawParty)) {
    if (personas.has(name)) continue;
    personas.set(name, {
      name,
      arcana: raw.race,
      level: raw.lvl,
      price: priceOf(raw),
      kind: 'party',
    });
  }

  const byArcana = new Map<string, Persona[]>();
  for (const persona of personas.values()) {
    const list = byArcana.get(persona.arcana);
    if (list) {
      list.push(persona);
    } else {
      byArcana.set(persona.arcana, [persona]);
    }
  }
  for (const list of byArcana.values()) {
    list.sort((a, b) => a.level - b.level);
  }

  const pool = [...personas.values()].filter(isEligible);
  return { personas, byArcana, pool };
}
