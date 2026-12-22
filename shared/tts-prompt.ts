/**
 * Prompt builder for Gemini 3.1 Flash TTS (multi-speaker podcast).
 *
 * Structure follows the official "director's notes" layout, plus three rules for
 * long (5+ min) episodes:
 *
 *  1. Everything that is direction only sits above an explicit
 *     `#### TRANSCRIPT` delimiter, and the preamble says the direction must not
 *     be spoken. Without the delimiter the model can read stage directions aloud.
 *  2. Long scripts are split into chunks (`splitTranscriptIntoChunks`), one TTS
 *     request per speaker turn (each `Host:` / `CoHost:` utterance). 3.1 drifts
 *     within a single long generation; short turns keep each request small.
 *     An unusually long single turn may still be split by character limit — see
 *     DEFAULT_TTS_CHUNK_MAX_CHARS.
 *  3. Direction is phrased affirmatively. cookbook#1292 blames dampening words
 *     ("quiet", "flat", "relaxed", "no rush", …) for the fade; we could not
 *     reproduce that as the cause, but the notes ask for constant volume and
 *     energy anyway (higher starting level, no downside), and per-speaker tone
 *     strings are passed through as-is.
 */

export interface TtsSpeakerDirection {
  name: string;
  tone: string;
}

export interface BuildTtsPromptInput {
  /** Free-form scene / situation text (`tts.instructions`). */
  instructions?: string | null;
  host: TtsSpeakerDirection;
  /** Omit for single-speaker output. */
  cohost?: TtsSpeakerDirection;
  /** The dialogue script (`Host: …\nCoHost: …`). */
  transcript: string;
}

export const TTS_TRANSCRIPT_MARKER = "#### TRANSCRIPT";

const PREAMBLE =
  "Synthesize speech for the performance defined below. " +
  "The AUDIO PROFILE, SCENE and DIRECTOR'S NOTES sections are direction only and must NOT be spoken. " +
  `Speak only the text after "${TTS_TRANSCRIPT_MARKER}", and do not read the speaker labels aloud.`;

const DIRECTOR_NOTES = [
  "- Consistency: Deliver every line at the same clear, full volume and energy, from the first line to the last line of the episode.",
  "- Articulation: Crisp, well-enunciated speech with natural conversational tempo and a short natural pause at each change of speaker.",
];

export function buildTtsPrompt(input: BuildTtsPromptInput): string {
  const speakers = [input.host, input.cohost].filter(
    (s): s is TtsSpeakerDirection => s !== undefined,
  );

  const sections = [
    PREAMBLE,
    ["## AUDIO PROFILE", ...speakers.map((s) => `- ${s.name}: ${s.tone}`)].join("\n"),
  ];

  const scene = input.instructions?.trim();
  if (scene) sections.push(`## SCENE\n${scene}`);

  sections.push(["## DIRECTOR'S NOTES", ...DIRECTOR_NOTES].join("\n"));
  sections.push(`${TTS_TRANSCRIPT_MARKER}\n${input.transcript}`);

  return sections.join("\n\n");
}

/**
 * Upper bound on a single TTS request when one speaker turn is unusually long
 * (multi-speaker TTS requires each request to start with a label). Normal turns
 * stay one request each. Tunable via `tts.chunk_max_chars` (minimum 100).
 */
export const DEFAULT_TTS_CHUNK_MAX_CHARS = 200;

/**
 * Split a `Speaker: text` script into one TTS chunk per speaker turn. When a
 * single turn exceeds `maxChars`, split its text into multiple labeled pieces.
 * Lines without a known speaker label continue the previous turn.
 */
export function splitTranscriptIntoChunks(
  transcript: string,
  opts: { maxChars: number; speakerNames: readonly string[] },
): string[] {
  const { maxChars, speakerNames } = opts;
  const startsTurn = (line: string) =>
    speakerNames.some((n) => line.startsWith(`${n}:`) || line.startsWith(`${n}：`));

  const turns: string[] = [];
  for (const raw of transcript.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) continue;
    if (turns.length === 0 || startsTurn(line)) turns.push(line);
    else turns[turns.length - 1] += `\n${line}`;
  }

  const chunks: string[] = [];
  for (const turn of turns) {
    chunks.push(...splitLongSpeakerTurn(turn, maxChars, speakerNames));
  }
  return chunks;
}

/** Split one speaker turn so every piece is at most `maxChars` and starts with a label. */
function splitLongSpeakerTurn(
  turn: string,
  maxChars: number,
  speakerNames: readonly string[],
): string[] {
  if (turn.length <= maxChars) return [turn];

  const firstLine = turn.split("\n")[0] ?? turn;
  let label = "";
  for (const name of speakerNames) {
    if (firstLine.startsWith(`${name}:`)) {
      label = `${name}:`;
      break;
    }
    if (firstLine.startsWith(`${name}：`)) {
      label = `${name}：`;
      break;
    }
  }
  if (!label) return [turn];

  const lines = turn.split("\n");
  const firstBody = lines[0].slice(label.length).trimStart();
  const body = lines.length > 1 ? `${firstBody}\n${lines.slice(1).join("\n")}` : firstBody;
  const prefix = `${label} `;
  const maxBody = maxChars - prefix.length;
  if (maxBody < 1) return [turn];

  const parts: string[] = [];
  for (let i = 0; i < body.length; i += maxBody) {
    parts.push(`${prefix}${body.slice(i, i + maxBody)}`);
  }
  return parts.length > 0 ? parts : [turn];
}
