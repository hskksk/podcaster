import type { NewVisualSpec } from './parse-v2'

export type ValidV2Fixture = { name: string; spec: NewVisualSpec }
export type InvalidV2Fixture = { name: string; spec: unknown; reason: string }

const LONG_LABEL =
  '非常に長いラベル: 降雨が土壌に浸透し、根から吸収されて作物の成長を支え、蒸散によって再び大気へ戻るまでの一連の関係を説明するための長い日本語ラベル'

export const VALID_V2_FIXTURES = [
  {
    name: 'cycle-self-loop-bidirectional-japanese',
    spec: {
      type: 'cycle',
      title: '降雨と土壌水分の因果ループ',
      caption: '自己ループ、双方向の辺、平行な辺、長い日本語ラベルを含む。',
      nodes: [
        { id: 'rain', label: '降雨量の増加', detail: '短期的な入力' },
        { id: 'soil', label: '土壌水分量' },
        { id: 'growth', label: LONG_LABEL },
      ],
      edges: [
        { from: 'rain', to: 'soil', label: '浸透', polarity: '+' },
        { from: 'soil', to: 'rain', label: '蒸発', polarity: '-' },
        { from: 'soil', to: 'soil', label: '自己保持', polarity: 'unknown' },
        { from: 'rain', to: 'soil', label: '並列の浸透経路', polarity: '+' },
        { from: 'growth', to: 'soil', label: '根系による保持', polarity: '+' },
      ],
    },
  },
  {
    name: 'distribution-two-series-shared-axis',
    spec: {
      type: 'distribution',
      title: '都市部と農村部の気温分布',
      caption: '二つの系列は同じ値軸と密度尺度を共有する。',
      axisLabel: '気温',
      unit: '°C',
      basis: 'observed',
      series: [
        {
          label: '都市部',
          points: [
            { value: -5, density: 0.02 },
            { value: 0, density: 0.08 },
            { value: 10, density: 0.3 },
            { value: 20, density: 0.12 },
          ],
        },
        {
          label: '農村部',
          points: [
            { value: -5, density: 0.01 },
            { value: 0, density: 0.05 },
            { value: 10, density: 0.2 },
            { value: 20, density: 0.25 },
          ],
        },
      ],
    },
  },
  {
    name: 'bottleneck-tied-minimum',
    spec: {
      type: 'bottleneck',
      title: '工程能力のボトルネック',
      caption: '審査と承認が同じ最小比で並ぶ。',
      unit: '件/時',
      stages: [
        { id: 'intake', label: '受付', capacity: 100, required: 10 },
        { id: 'review', label: '審査', capacity: 40, required: 8 },
        { id: 'approve', label: '承認', capacity: 25, required: 5 },
        { id: 'notify', label: '通知', capacity: 80, required: 4 },
      ],
    },
  },
  {
    name: 'layers-japanese-order',
    spec: {
      type: 'layers',
      title: 'システムの積層',
      caption: '記載順に上から下へ積み重なる。',
      layers: [
        {
          label: 'プレゼンテーション層',
          detail: '利用者との接点',
          items: [{ label: '画面' }, { label: '入力検証' }],
        },
        {
          label: 'アプリケーション層',
          items: [{ label: 'ユースケース', detail: '処理の調整' }],
        },
        {
          label: 'ドメイン層',
          items: [{ label: 'エンティティ' }, { label: '値オブジェクト' }, { label: '集約' }],
        },
        { label: 'インフラストラクチャ層', items: [] },
      ],
    },
  },
  {
    name: 'heatmap-numeric-null-missing',
    spec: {
      type: 'heatmap',
      title: '時間帯別の利用数',
      caption: 'null は欠損を表し、0 とは区別する。',
      rows: [
        { id: 'mon', label: '月曜日' },
        { id: 'tue', label: '火曜日' },
        { id: 'wed', label: '水曜日' },
      ],
      columns: [
        { id: 'am', label: '午前' },
        { id: 'pm', label: '午後' },
      ],
      cells: [
        { row: 'mon', column: 'am', value: 12 },
        { row: 'mon', column: 'pm', value: null },
        { row: 'tue', column: 'am', value: 0 },
        { row: 'tue', column: 'pm', value: 7 },
        { row: 'wed', column: 'am', value: 99 },
      ],
      scale: { kind: 'numeric', min: 0, max: 100 },
    },
  },
  {
    name: 'heatmap-ordinal-with-missing',
    spec: {
      type: 'heatmap',
      title: '優先度の順序カテゴリ',
      rows: [{ id: 'r1', label: '項目1' }],
      columns: [
        { id: 'c1', label: '列1' },
        { id: 'c2', label: '列2' },
      ],
      cells: [
        { row: 'r1', column: 'c1', value: '高' },
        { row: 'r1', column: 'c2', value: null },
      ],
      scale: { kind: 'ordinal', values: ['低', '中', '高'] },
    },
  },
  {
    name: 'decomposition-quantitative-residual',
    spec: {
      type: 'decomposition',
      title: '費用の内訳',
      caption: '残差を明示した定量構成。',
      mode: 'quantitative',
      unit: '円',
      total: { label: '総費用', value: 1000 },
      parts: [
        {
          label: '人件費',
          value: 600,
          children: [
            { label: '給与', value: 400 },
            { label: '福利厚生', value: 200 },
          ],
        },
        { label: '設備費', value: 300 },
        { label: 'その他（残差）', value: 100 },
      ],
    },
  },
  {
    name: 'decomposition-structure',
    spec: {
      type: 'decomposition',
      title: '作業の構成',
      mode: 'structure',
      total: { label: '作業全体' },
      parts: [
        {
          label: '準備',
          children: [{ label: '確認' }, { label: '材料' }],
        },
        { label: '実施' },
      ],
    },
  },
] satisfies ValidV2Fixture[]

export const INVALID_V2_FIXTURES = [
  {
    name: 'cycle-unknown-endpoint',
    spec: {
      type: 'cycle',
      title: '不明な端点',
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'missing' }],
    },
    reason: 'edge endpoints must reference declared node ids',
  },
  {
    name: 'cycle-duplicate-node-id',
    spec: {
      type: 'cycle',
      title: '重複したノード',
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'a', label: 'A2' },
      ],
      edges: [{ from: 'a', to: 'a' }],
    },
    reason: 'node ids must be unique',
  },
  {
    name: 'cycle-invalid-polarity',
    spec: {
      type: 'cycle',
      title: '不正な極性',
      nodes: [
        { id: 'a', label: 'A' },
        { id: 'b', label: 'B' },
      ],
      edges: [{ from: 'a', to: 'b', polarity: 'positive' }],
    },
    reason: 'polarity is limited to +, -, or unknown',
  },
  {
    name: 'distribution-negative-density',
    spec: {
      type: 'distribution',
      title: '負の密度',
      axisLabel: '値',
      basis: 'illustrative',
      series: [
        {
          label: '系列',
          points: [
            { value: 0, density: -0.1 },
            { value: 1, density: 0.5 },
          ],
        },
      ],
    },
    reason: 'density must be finite and non-negative',
  },
  {
    name: 'distribution-non-increasing-values',
    spec: {
      type: 'distribution',
      title: '増加しない値',
      axisLabel: '値',
      basis: 'illustrative',
      series: [
        {
          label: '系列',
          points: [
            { value: 1, density: 0.1 },
            { value: 1, density: 0.2 },
          ],
        },
      ],
    },
    reason: 'values must strictly increase within each series',
  },
  {
    name: 'distribution-missing-basis',
    spec: {
      type: 'distribution',
      title: 'basis なし',
      axisLabel: '値',
      series: [
        {
          label: '系列',
          points: [
            { value: 0, density: 0.1 },
            { value: 1, density: 0.2 },
          ],
        },
      ],
    },
    reason: 'basis is required',
  },
  {
    name: 'bottleneck-required-zero',
    spec: {
      type: 'bottleneck',
      title: 'required が 0',
      unit: '件',
      stages: [{ id: 'a', label: 'A', capacity: 10, required: 0 }],
    },
    reason: 'required must be strictly greater than zero',
  },
  {
    name: 'bottleneck-negative-capacity',
    spec: {
      type: 'bottleneck',
      title: '負の capacity',
      unit: '件',
      stages: [{ id: 'a', label: 'A', capacity: -1, required: 1 }],
    },
    reason: 'capacity must be non-negative',
  },
  {
    name: 'layers-empty',
    spec: {
      type: 'layers',
      title: '層なし',
      layers: [],
    },
    reason: 'at least one layer is required',
  },
  {
    name: 'heatmap-unknown-cell',
    spec: {
      type: 'heatmap',
      title: '不明なセル',
      rows: [{ id: 'r', label: 'R' }],
      columns: [{ id: 'c', label: 'C' }],
      cells: [{ row: 'r', column: 'unknown', value: 1 }],
      scale: { kind: 'numeric', min: 0, max: 10 },
    },
    reason: 'cell row and column must reference declared ids',
  },
  {
    name: 'heatmap-out-of-range-cell',
    spec: {
      type: 'heatmap',
      title: '範囲外のセル',
      rows: [{ id: 'r', label: 'R' }],
      columns: [{ id: 'c', label: 'C' }],
      cells: [{ row: 'r', column: 'c', value: 11 }],
      scale: { kind: 'numeric', min: 0, max: 10 },
    },
    reason: 'numeric cell values must stay within the scale range',
  },
  {
    name: 'heatmap-duplicate-cell',
    spec: {
      type: 'heatmap',
      title: '重複したセル',
      rows: [{ id: 'r', label: 'R' }],
      columns: [{ id: 'c', label: 'C' }],
      cells: [
        { row: 'r', column: 'c', value: 1 },
        { row: 'r', column: 'c', value: 2 },
      ],
      scale: { kind: 'numeric', min: 0, max: 10 },
    },
    reason: 'cell coordinates must be unique',
  },
  {
    name: 'heatmap-unknown-ordinal-value',
    spec: {
      type: 'heatmap',
      title: '順序カテゴリ外の値',
      rows: [{ id: 'r', label: 'R' }],
      columns: [{ id: 'c', label: 'C' }],
      cells: [{ row: 'r', column: 'c', value: '最高' }],
      scale: { kind: 'ordinal', values: ['低', '中', '高'] },
    },
    reason: 'ordinal cell values must be one of the declared scale values',
  },
  {
    name: 'decomposition-child-sum-mismatch',
    spec: {
      type: 'decomposition',
      title: '子の合計不一致',
      mode: 'quantitative',
      total: { label: '合計', value: 100 },
      parts: [
        {
          label: '親',
          value: 100,
          children: [
            { label: '子1', value: 40 },
            { label: '子2', value: 50 },
          ],
        },
      ],
    },
    reason: 'each parent must equal the sum of its children, including an explicit residual child',
  },
  {
    name: 'decomposition-parts-sum-mismatch',
    spec: {
      type: 'decomposition',
      title: '部品合計不一致',
      mode: 'quantitative',
      total: { label: '合計', value: 100 },
      parts: [
        { label: 'A', value: 60 },
        { label: 'B', value: 30 },
      ],
    },
    reason: 'parts must sum to total, including an explicit residual part',
  },
  {
    name: 'decomposition-structure-numeric-total',
    spec: {
      type: 'decomposition',
      title: '構成モードの数値',
      mode: 'structure',
      total: { label: '合計', value: 10 },
      parts: [{ label: 'A' }],
    },
    reason: 'structure mode must not contain numeric values, including total',
  },
  {
    name: 'decomposition-structure-numeric-child',
    spec: {
      type: 'decomposition',
      title: '構成モードの子数値',
      mode: 'structure',
      total: { label: '合計' },
      parts: [{ label: 'A', children: [{ label: 'B', value: 1 }] }],
    },
    reason: 'structure mode must not contain numeric values in any child',
  },
  {
    name: 'unknown-field',
    spec: {
      type: 'layers',
      title: '未知のフィールド',
      layers: [{ label: '層', items: [] }],
      extra: true,
    },
    reason: 'unknown fields are rejected',
  },
  {
    name: 'non-finite-density',
    spec: {
      type: 'distribution',
      title: '非有限の密度',
      axisLabel: '値',
      basis: 'illustrative',
      series: [
        {
          label: '系列',
          points: [
            { value: 0, density: Number.POSITIVE_INFINITY },
            { value: 1, density: 0.5 },
          ],
        },
      ],
    },
    reason: 'non-finite numbers are rejected',
  },
  {
    name: 'oversized-distribution',
    spec: {
      type: 'distribution',
      title: '過大な点列',
      axisLabel: '値',
      basis: 'illustrative',
      series: [
        {
          label: '系列',
          points: Array.from({ length: 301 }, (_, i) => ({ value: i, density: 0 })),
        },
      ],
    },
    reason: 'series point arrays are capped at 300',
  },
] satisfies InvalidV2Fixture[]
