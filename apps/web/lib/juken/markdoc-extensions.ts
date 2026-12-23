import type { MarkdocExtensions } from "@hskksk/markdoc-react/server";
import { characterIds, getJukenCharacters } from "./characters-load";

const characterPattern = new RegExp(`^(${characterIds(getJukenCharacters()).join("|")})$`);

/** Markdoc schema for juken lesson bodies (not merged into wiki extensions). */
export const jukenMarkdocExtensions: MarkdocExtensions = {
  tags: {
    scene: {
      render: "JukenScene",
      attributes: {},
    },
    say: {
      render: "JukenSay",
      attributes: {
        character: {
          type: String,
          required: true,
          matches: characterPattern,
        },
        note: { type: String },
      },
    },
    term: {
      render: "JukenTerm",
      inline: true,
      attributes: {
        real: { type: String, required: true },
      },
    },
  },
};
