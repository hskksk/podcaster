import { fields } from "@keystatic/core";
import { block, wrapper } from "@keystatic/core/content-components";

function CalloutPreview(props: { type: "note" | "warning" | "error"; children?: React.ReactNode }) {
  const styles = {
    note: { border: "1px solid #3b82f6", background: "rgba(59,130,246,0.08)" },
    warning: { border: "1px solid #f59e0b", background: "rgba(245,158,11,0.1)" },
    error: { border: "1px solid #ef4444", background: "rgba(239,68,68,0.08)" },
  } as const;
  const s = styles[props.type];
  return (
    <div style={{ ...s, borderRadius: 8, padding: "10px 12px", margin: "8px 0", fontSize: 14 }}>
      <div style={{ fontWeight: 600, marginBottom: 4, textTransform: "capitalize" }}>{props.type}</div>
      <div>{props.children ?? "…"}</div>
    </div>
  );
}

function VisualizationPreview({label,version,alt,children}:{label:string;version:string;alt:string;children?:React.ReactNode}) {
  return <div style={{border:"1px dashed var(--ks-color-border, #888)",padding:12,borderRadius:8}}>
    <strong>{label} · v{version}</strong><p>{alt}</p>
    <p>JSON fence — preserve the payload; validate and preview before publishing.</p>
    {children}
  </div>;
}

export const markdocComponents = {
  visual: wrapper({
    label: "Semantic visualization",
    schema: {
      engine: fields.text({label:"Engine",defaultValue:"article-visual"}),
      version: fields.text({label:"Version",defaultValue:"1"}),
      alt: fields.text({label:"Alternative text"}),
    },
    ContentView: (props) => <VisualizationPreview label={props.value.engine} version={props.value.version} alt={props.value.alt}>{props.children}</VisualizationPreview>,
  }),
  graphics: wrapper({
    label: "Graphics",
    schema: {version: fields.text({label:"Version",defaultValue:"1"}),alt: fields.text({label:"Alternative text"})},
    ContentView: (props) => <VisualizationPreview label="Graphics" version={props.value.version} alt={props.value.alt}>{props.children}</VisualizationPreview>,
  }),
  model: wrapper({
    label: "Interactive model",
    schema: {version: fields.text({label:"Version",defaultValue:"1"}),alt: fields.text({label:"Alternative text"})},
    ContentView: (props) => <VisualizationPreview label="Model" version={props.value.version} alt={props.value.alt}>{props.children}</VisualizationPreview>,
  }),
  process: wrapper({
    label: "Business process",
    schema: {version: fields.text({label:"Version",defaultValue:"1"}),alt: fields.text({label:"Alternative text"})},
    ContentView: (props) => <VisualizationPreview label="Process" version={props.value.version} alt={props.value.alt}>{props.children}</VisualizationPreview>,
  }),
  chart: wrapper({
    label:"Chart",
    schema:{engine:fields.select({label:"Engine",options:[{label:"ECharts",value:"echarts"},{label:"Vega-Lite",value:"vega-lite"}],defaultValue:"echarts"}),height:fields.text({label:"Height"}),source:fields.text({label:"Optional JSON source"})},
    ContentView: (props) => <VisualizationPreview label={props.value.engine} version="JSON" alt="Restricted local-data chart">{props.children}</VisualizationPreview>,
  }),
  graph: wrapper({
    label:"Graph",
    schema:{engine:fields.text({label:"Engine",defaultValue:"cytoscape"}),height:fields.text({label:"Height"}),source:fields.text({label:"Optional JSON source"})},
    ContentView: (props) => <VisualizationPreview label={props.value.engine} version="JSON" alt="Restricted local-data graph">{props.children}</VisualizationPreview>,
  }),
  callout: wrapper({
    label: "Callout",
    schema: {
      type: fields.select({
        label: "Type",
        options: [
          { label: "Note", value: "note" },
          { label: "Warning", value: "warning" },
          { label: "Error", value: "error" },
        ],
        defaultValue: "note",
      }),
    },
    ContentView: (props) => (
      <CalloutPreview type={props.value.type as "note" | "warning" | "error"}>
        {props.children}
      </CalloutPreview>
    ),
  }),
  diagram: wrapper({
    label: "Diagram",
    schema: {
      type: fields.select({
        label: "Type",
        options: [
          { label: "Mermaid", value: "mermaid" },
          { label: "D2", value: "d2" },
        ],
        defaultValue: "mermaid",
      }),
    },
    ContentView: (props) => (
      <div
        style={{
          border: "1px dashed var(--ks-color-border, #888)",
          borderRadius: 8,
          padding: 12,
          margin: "8px 0",
          fontFamily: "monospace",
          fontSize: 13,
        }}
      >
        {props.value.type === "d2" ? "D2 diagram" : "Mermaid diagram"}
        {props.children ? <div style={{ marginTop: 8 }}>{props.children}</div> : null}
      </div>
    ),
  }),
  math: wrapper({
    label: "Math",
    schema: {
      display: fields.checkbox({ label: "Display block", defaultValue: true }),
    },
    ContentView: (props) => (
      <div
        style={{
          fontFamily: "serif",
          fontStyle: "italic",
          padding: props.value.display ? "12px 0" : 0,
          textAlign: props.value.display ? "center" : "inherit",
        }}
      >
        {props.children ?? "∑ …"}
      </div>
    ),
  }),
  podcastPlayer: block({
    label: "Podcast player",
    schema: {
      episodeId: fields.text({ label: "Episode ID" }),
    },
    ContentView: (props) => (
      <div
        style={{
          border: "1px solid var(--ks-color-border, #888)",
          borderRadius: 8,
          padding: "10px 12px",
          margin: "8px 0",
          fontSize: 14,
        }}
      >
        Podcast player
        {props.value.episodeId ? ` · episode ${props.value.episodeId}` : ""}
      </div>
    ),
  }),
};

const podcastOptions = [
  { label: "Queued", value: "queued" },
  { label: "None", value: "none" },
  { label: "Published", value: "published" },
  { label: "Skipped", value: "skipped" },
] as const;

export const podcastSelectDocs = fields.select({
  label: "Podcast",
  description:
    "queued（Wiki 既定）= main マージ後に GitHub Actions が ingest（台本・音声・挿絵）し、成功後 published に書き戻します。none = ナレッジのみ。",
  options: [...podcastOptions],
  defaultValue: "queued",
});

export const podcastSelectWebClips = fields.select({
  label: "Podcast",
  description:
    "none（Web Clip 既定）= ナレッジのみ。queued にすると main マージ後に ingest（台本・音声・挿絵）します。",
  options: [...podcastOptions],
  defaultValue: "none",
});

/** @deprecated Use podcastSelectDocs or podcastSelectWebClips */
export const podcastSelect = podcastSelectDocs;
