import fs from "node:fs";
import path from "node:path";
import yaml from "js-yaml";
import { historyMapGeoPath, historyMapRenderPath, historyMapTopologyPath, jukenDir } from "../../../scripts/lib/content-paths";
import { parseConfusions } from "../lib/juken/history-map/confusions";
import { parseNotation } from "../lib/juken/history-map/notation";
import { buildEventById, parseThemeTrails } from "../lib/juken/history-map/theme-trails";

const root = path.join(jukenDir(), "history-map");
const metaPath = path.join(root, "meta.yml");
const eventsPath = path.join(root, "events.json");
const warsPath = path.join(root, "wars.json");

if (!fs.existsSync(eventsPath) || !fs.existsSync(metaPath)) {
  console.error("juken-history-map-check: no bundle at content/juken/history-map (set CONTENT_ROOT?)");
  process.exit(1);
}
if (!fs.existsSync(historyMapGeoPath())) {
  console.error(`juken-history-map-check: missing geo at ${historyMapGeoPath()}`);
  process.exit(1);
}
if (!fs.existsSync(historyMapRenderPath())) {
  console.error(`juken-history-map-check: missing render at ${historyMapRenderPath()}`);
  process.exit(1);
}
if (!fs.existsSync(historyMapTopologyPath())) {
  console.error(`juken-history-map-check: missing topology at ${historyMapTopologyPath()}`);
  process.exit(1);
}

const meta = yaml.load(fs.readFileSync(metaPath, "utf8")) as {
  yearMin: number;
  yearMax: number;
  yearStops?: number[];
  defaultYear?: number;
};
const events = JSON.parse(fs.readFileSync(eventsPath, "utf8")) as {
  year: number;
  axis: string;
  title: string;
  id?: string;
  examTier?: string;
}[];
const wars = JSON.parse(fs.readFileSync(warsPath, "utf8")) as Record<string, unknown>;

let errors = 0;
for (const e of events) {
  if (e.year < meta.yearMin || e.year > meta.yearMax) {
    console.error(`juken-history-map-check: year out of range: ${e.title} (${e.year})`);
    errors++;
  }
  if (e.axis === "w" && !wars[e.title]) {
    console.warn(`juken-history-map-check: warn war event without overlay: ${e.title}`);
  }
}

for (let i = 1; i < events.length; i++) {
  if (events[i]!.year < events[i - 1]!.year) {
    console.error("juken-history-map-check: events.json is not sorted by year");
    errors++;
    break;
  }
}

const figuresPath = path.join(root, "figures.json");
if (fs.existsSync(figuresPath)) {
  const figures = JSON.parse(fs.readFileSync(figuresPath, "utf8")) as Record<
    string,
    { name?: string; imageUrl?: string; license?: string; credit?: string; sourceUrl?: string }
  >;
  for (const [key, fig] of Object.entries(figures)) {
    if (!fig.imageUrl || !fig.license || !fig.credit || !fig.sourceUrl) {
      console.error(`juken-history-map-check: incomplete figure: ${key}`);
      errors++;
    }
    if (fig.imageUrl && isLikelyNonPortraitFile(fig.imageUrl)) {
      console.error(`juken-history-map-check: non-portrait image (花押など): ${key}`);
      errors++;
    }
  }
  console.log(`juken-history-map-check: figures ${Object.keys(figures).length}`);
}

const eventTitles = events.map((e) => e.title);
const eventById = buildEventById(events as import("../lib/juken/history-map/types").HistoryEvent[]);
const eventIds = events.map((e) => e.id).filter((id): id is string => typeof id === "string");
if (eventIds.length) {
  const seen = new Set<string>();
  for (const id of eventIds) {
    if (seen.has(id)) {
      console.error(`juken-history-map-check: duplicate event id: ${id}`);
      errors++;
    }
    seen.add(id);
  }
  console.log(`juken-history-map-check: event ids ${eventIds.length}`);
}

const themeTrailsPath = path.join(root, "theme-trails.json");
if (fs.existsSync(themeTrailsPath)) {
  const { doc, errors: themeErrors } = parseThemeTrails(JSON.parse(fs.readFileSync(themeTrailsPath, "utf8")), eventById);
  for (const message of themeErrors) {
    console.error(`juken-history-map-check: theme-trails ${message}`);
    errors++;
  }
  if (doc) console.log(`juken-history-map-check: theme-trails ${doc.themes.length} themes`);
}

const confusionsPath = path.join(root, "confusions.json");
if (fs.existsSync(confusionsPath)) {
  const { pairs, errors: confusionErrors } = parseConfusions(
    JSON.parse(fs.readFileSync(confusionsPath, "utf8")),
    eventTitles,
  );
  for (const message of confusionErrors) {
    console.error(`juken-history-map-check: confusions ${message}`);
    errors++;
  }
  console.log(`juken-history-map-check: confusions ${pairs.length}`);
}

const notationPath = path.join(root, "notation.json");
if (fs.existsSync(notationPath)) {
  const { notes, errors: notationErrors } = parseNotation(
    JSON.parse(fs.readFileSync(notationPath, "utf8")),
    eventTitles,
  );
  for (const message of notationErrors) {
    console.error(`juken-history-map-check: notation ${message}`);
    errors++;
  }
  console.log(`juken-history-map-check: notation ${notes.length}`);
}

const knowledgesGeo = path.join(root, "geo.json");
if (fs.existsSync(knowledgesGeo)) {
  console.warn("juken-history-map-check: warn geo.json still in knowledges (should be podcaster-only)");
}

function isLikelyNonPortraitFile(url: string): boolean {
  const base = decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? "").toLowerCase();
  return /(?:^|[_\s.-])(kaou|kao|kaku|inpo|inko)|花押|署名|印章|family[\s_-]?crest|coat[\s_-]?of[\s_-]?arms|_kaou\b|_kao\b/.test(
    base,
  );
}

const render = JSON.parse(fs.readFileSync(historyMapRenderPath(), "utf8")) as {
  land?: string[];
  regionFills?: unknown[];
};
if (!render.land?.length || !render.regionFills?.length) {
  console.error("juken-history-map-check: render.json missing land or regionFills");
  errors++;
}

const eventYears = [...new Set(events.map((e) => e.year))].sort((a, b) => a - b);
const stops = meta.yearStops?.length
  ? [...new Set([...meta.yearStops, ...eventYears])].sort((a, b) => a - b)
  : eventYears;
if (meta.defaultYear != null && !stops.includes(meta.defaultYear)) {
  console.warn(`juken-history-map-check: warn defaultYear ${meta.defaultYear} not in yearStops; UI will snap`);
}
console.log(`juken-history-map-check: yearStops ${stops.length} (${stops[0]}..${stops[stops.length - 1]})`);

if (errors > 0) process.exit(1);
console.log(`juken-history-map-check: ok (${events.length} events)`);