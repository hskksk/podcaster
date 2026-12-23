import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { jukenDir } from "../../../../scripts/lib/content-paths";
import {
  CHARACTER_VISUALS,
  CHARACTER_VISUAL_IDS,
  type CharacterId,
  type CharacterTone,
  type CharacterVisual,
} from "./character-visuals";

export const JUKEN_CHARACTERS_YAML = "characters.yaml";

export type JukenCharacter = CharacterVisual & {
  id: CharacterId;
  name: string;
};

type YamlCharacterRow = {
  id?: unknown;
  name?: unknown;
};

type YamlCharactersFile = {
  characters?: unknown;
};

function readString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function jukenCharactersYamlPath(jukenRoot = jukenDir()): string {
  return path.join(jukenRoot, JUKEN_CHARACTERS_YAML);
}

export function loadJukenCharactersFromYaml(
  jukenRoot = jukenDir(),
): { id: CharacterId; name: string }[] {
  const file = jukenCharactersYamlPath(jukenRoot);
  if (!fs.existsSync(file)) {
    throw new Error(
      `juken characters: missing ${path.join("content/juken", JUKEN_CHARACTERS_YAML)} under CONTENT_ROOT (${jukenRoot}). ` +
        "Merge hskksk/knowledges PR #129 or set CONTENT_ROOT to a checkout that includes it.",
    );
  }

  const raw = yaml.load(fs.readFileSync(file, "utf8")) as YamlCharactersFile;
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.characters)) {
    throw new Error(`juken characters: ${file} must contain a top-level "characters" array`);
  }

  const visualIds = new Set(CHARACTER_VISUAL_IDS);
  const seen = new Set<string>();
  const rows: { id: CharacterId; name: string }[] = [];

  for (const [index, item] of raw.characters.entries()) {
    const row = item as YamlCharacterRow;
    const id = readString(row.id);
    const name = readString(row.name);
    const label = `${file} characters[${index}]`;

    if (!id) throw new Error(`juken characters: ${label} is missing id`);
    if (!name) throw new Error(`juken characters: ${label} (${id}) is missing name`);
    if (seen.has(id)) throw new Error(`juken characters: duplicate id "${id}" in ${file}`);
    seen.add(id);

    if (!visualIds.has(id as CharacterId)) {
      throw new Error(
        `juken characters: id "${id}" in ${file} has no podcaster visuals entry (apps/web/lib/juken/character-visuals.ts)`,
      );
    }

    rows.push({ id: id as CharacterId, name });
  }

  const missingVisuals = CHARACTER_VISUAL_IDS.filter((id) => !seen.has(id));
  if (missingVisuals.length > 0) {
    throw new Error(
      `juken characters: ${file} is missing ids defined in character-visuals.ts: ${missingVisuals.join(", ")}`,
    );
  }

  return rows;
}

export function mergeJukenCharacters(
  rows: readonly { id: CharacterId; name: string }[],
): readonly JukenCharacter[] {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    ...CHARACTER_VISUALS[row.id],
  }));
}

let cachedRoot: string | null = null;
let cachedCharacters: readonly JukenCharacter[] | null = null;

/** Load and cache the merged catalog for the current CONTENT_ROOT juken tree. */
export function getJukenCharacters(jukenRoot = jukenDir()): readonly JukenCharacter[] {
  const resolved = path.resolve(jukenRoot);
  if (cachedCharacters && cachedRoot === resolved) return cachedCharacters;
  const merged = mergeJukenCharacters(loadJukenCharactersFromYaml(resolved));
  cachedRoot = resolved;
  cachedCharacters = merged;
  return merged;
}

export function characterById(id: string, catalog = getJukenCharacters()): JukenCharacter | null {
  return catalog.find((c) => c.id === id) ?? null;
}

export function characterByName(name: string, catalog = getJukenCharacters()): JukenCharacter | null {
  return catalog.find((c) => c.name === name) ?? null;
}

export function characterIds(catalog = getJukenCharacters()): CharacterId[] {
  return catalog.map((c) => c.id);
}

export type { CharacterId, CharacterTone };