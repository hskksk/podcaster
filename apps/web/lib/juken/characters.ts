import "server-only";

import {
  characterById as lookupById,
  characterByName as lookupByName,
  characterIds,
  getJukenCharacters,
  type CharacterId,
  type CharacterTone,
  type JukenCharacter,
} from "./characters-load";

export type { CharacterId, CharacterTone, JukenCharacter };

const catalog = getJukenCharacters();

export const CHARACTERS: readonly JukenCharacter[] = catalog;
export const CHARACTER_IDS: CharacterId[] = characterIds(catalog);

export function characterById(id: string) {
  return lookupById(id, catalog);
}

export function characterByName(name: string) {
  return lookupByName(name, catalog);
}