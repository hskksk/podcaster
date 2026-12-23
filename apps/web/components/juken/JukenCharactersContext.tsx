"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { CharacterId, CharacterVisual } from "../../lib/juken/character-visuals";

/** Merged catalog row passed from the server layout (name from knowledges YAML). */
export type ClientJukenCharacter = CharacterVisual & { id: CharacterId; name: string };

type JukenCharactersContextValue = {
  characters: readonly ClientJukenCharacter[];
  byId: ReadonlyMap<string, ClientJukenCharacter>;
};

const JukenCharactersContext = createContext<JukenCharactersContextValue | null>(null);

export function JukenCharactersProvider(props: {
  characters: readonly ClientJukenCharacter[];
  children: ReactNode;
}) {
  const value = useMemo(() => {
    const byId = new Map(props.characters.map((c) => [c.id, c]));
    return { characters: props.characters, byId };
  }, [props.characters]);
  return <JukenCharactersContext.Provider value={value}>{props.children}</JukenCharactersContext.Provider>;
}

export function useJukenCharacters(): readonly ClientJukenCharacter[] {
  const ctx = useContext(JukenCharactersContext);
  if (!ctx) {
    throw new Error("useJukenCharacters must be used within JukenCharactersProvider");
  }
  return ctx.characters;
}

export function useJukenCharacter(id: string): ClientJukenCharacter | null {
  const ctx = useContext(JukenCharactersContext);
  if (!ctx) return null;
  return ctx.byId.get(id) ?? null;
}