# 可視化カタログ

図の種類と用途が分かるサンプル集です。数値は説明用です。

## Article Visual v1 の基本図

### カードで要点を並べる

{% visual engine="article-visual" version="1" alt="Three capabilities" %}
```json
{
  "type": "cards",
  "title": "Three capabilities",
  "items": [
    {
      "label": "Observe"
    },
    {
      "label": "Evaluate"
    },
    {
      "label": "Act"
    }
  ]
}
```
{% /visual %}

### 短い手順を順番に示す

{% visual engine="article-visual" version="1" alt="From input to result" %}
```json
{
  "type": "sequence",
  "title": "From input to result",
  "mode": "steps",
  "items": [
    {
      "label": "Input"
    },
    {
      "label": "Process"
    },
    {
      "label": "Output"
    }
  ]
}
```
{% /visual %}

### 要求と応答のやり取り

{% visual engine="article-visual" version="1" alt="Request and response" %}
```json
{
  "type": "interaction",
  "title": "Request and response",
  "actors": [
    {
      "id": "client",
      "label": "Client"
    },
    {
      "id": "server",
      "label": "Server"
    }
  ],
  "steps": [
    {
      "from": "client",
      "to": "server",
      "label": "Request"
    },
    {
      "from": "server",
      "to": "client",
      "label": "Response"
    }
  ]
}
```
{% /visual %}

### 同じ評価軸で二案を比較する

{% visual engine="article-visual" version="1" alt="常設権限と短命な能力を比較する" %}
```json
{
  "type": "comparison",
  "title": "常設権限を短命な能力へ置き換える",
  "sides": [{ "label": "常設権限" }, { "label": "短命な能力", "emphasis": true }],
  "rows": [
    { "axis": "有効期間", "cells": [{ "label": "失効まで残る" }, { "label": "必要な時間だけ" }] },
    { "axis": "漏えい時", "cells": [{ "label": "長期間悪用" }, { "label": "時間経過で失効" }] }
  ]
}
```
{% /visual %}

### 選択肢の利点と注意点

{% visual engine="article-visual" version="1" alt="Trade-offs" %}
```json
{
  "type": "pros_cons",
  "title": "Trade-offs",
  "sides": [
    {
      "label": "Pros",
      "items": [
        {
          "label": "Fast"
        },
        {
          "label": "Simple"
        }
      ]
    },
    {
      "label": "Cons",
      "items": [
        {
          "label": "Cost"
        },
        {
          "label": "Constraints"
        }
      ]
    }
  ]
}
```
{% /visual %}

### 親子関係をツリーで示す

{% visual engine="article-visual" version="1" alt="System" %}
```json
{
  "type": "hierarchy",
  "title": "System",
  "root": {
    "label": "Root",
    "children": [
      {
        "label": "A"
      },
      {
        "label": "B"
      }
    ]
  }
}
```
{% /visual %}

### 分岐・合流する依存関係

矢印は公開に必要な依存関係を示します。検証と承認が両方そろうと公開できます。

{% visual engine="article-visual" version="1" alt="依頼が検証と承認に分かれ、両方がそろうと公開に合流する" %}
```json
{
  "type": "flow",
  "title": "検証と承認がそろうと公開できる",
  "nodes": [
    { "id": "request", "label": "公開の依頼", "icon": "document" },
    { "id": "check", "label": "形式の検証", "icon": "shield" },
    { "id": "approve", "label": "公開の承認" },
    { "id": "publish", "label": "公開", "emphasis": true, "icon": "service" }
  ],
  "edges": [
    { "from": "request", "to": "check" },
    { "from": "request", "to": "approve" },
    { "from": "check", "to": "publish" },
    { "from": "approve", "to": "publish" }
  ]
}
```
{% /visual %}

### 影響と労力の二軸で分類する

{% visual engine="article-visual" version="1" alt="Decision space" %}
```json
{
  "type": "matrix",
  "title": "Decision space",
  "xAxis": {
    "low": "Low effort",
    "high": "High effort"
  },
  "yAxis": {
    "low": "Low impact",
    "high": "High impact"
  },
  "items": [
    {
      "label": "A",
      "quadrant": "low-high"
    },
    {
      "label": "B",
      "quadrant": "high-low"
    }
  ]
}
```
{% /visual %}

### 同じ単位の値を棒で比較する

{% visual engine="article-visual" version="1" alt="権限の有効期間を短縮する" %}
```json
{
  "type": "chart",
  "title": "権限の有効期間を短縮する",
  "variant": "bar",
  "unit": "分",
  "values": [
    { "label": "常設キー", "value": 1440 },
    { "label": "短命な能力", "value": 15, "emphasis": true }
  ]
}
```
{% /visual %}

## Article Visual v2 の意味図

### 双方向の因果と自己ループ

{% visual engine="article-visual" version="2" alt="睡眠不足が集中力を下げ、さらに睡眠不足を招く悪循環。焦りは睡眠不足を強める自己ループを持ち、集中力低下から睡眠不足へ戻る双方向の関係。" %}
```json
{
  "type": "cycle",
  "title": "睡眠不足は集中力を下げ、さらなる睡眠不足を招く",
  "nodes": [
    { "id": "sleep", "label": "睡眠不足" },
    { "id": "focus", "label": "集中力低下" },
    { "id": "anxiety", "label": "焦り" }
  ],
  "edges": [
    { "from": "sleep", "to": "focus", "label": "注意力が落ちる", "polarity": "+" },
    { "from": "focus", "to": "sleep", "label": "作業が長引く", "polarity": "+" },
    { "from": "anxiety", "to": "sleep", "label": "寝つきが悪くなる", "polarity": "+" },
    { "from": "anxiety", "to": "anxiety", "label": "自己強化", "polarity": "+" }
  ]
}
```
{% /visual %}

### 二つの分布の広がりを比較する

{% visual engine="article-visual" version="2" alt="平日と休日の起床時刻の分布。平日は7時前後に集中し、休日は遅く広がる。説明用の例示データで、単位は時。" %}
```json
{
  "type": "distribution",
  "title": "平日と休日の起床時刻",
  "axisLabel": "起床時刻",
  "unit": "時",
  "basis": "illustrative",
  "caption": "説明用の例示データで、観測値ではない。",
  "series": [
    {
      "label": "平日",
      "points": [
        { "value": 5.5, "density": 0.1 },
        { "value": 6.5, "density": 0.8 },
        { "value": 7.5, "density": 0.4 },
        { "value": 8.5, "density": 0.1 }
      ]
    },
    {
      "label": "休日",
      "points": [
        { "value": 5.5, "density": 0.05 },
        { "value": 6.5, "density": 0.3 },
        { "value": 7.5, "density": 0.7 },
        { "value": 8.5, "density": 0.5 }
      ]
    }
  ]
}
```
{% /visual %}

### 工程の処理能力と同率のボトルネック

各工程の能力を 1 件あたりの必要量で割って比較します。最小値が同じ工程は両方表示します。

{% visual engine="article-visual" version="2" alt="申請処理の工程別処理能力。受付と一次審査がともに毎時60件で同率の最小、最終承認は毎時100件。単位は件/時。" %}
```json
{
  "type": "bottleneck",
  "title": "申請処理の工程別処理能力",
  "unit": "件/時",
  "stages": [
    { "id": "receive", "label": "受付", "capacity": 120, "required": 2 },
    { "id": "review", "label": "一次審査", "capacity": 90, "required": 1.5 },
    { "id": "approve", "label": "最終承認", "capacity": 100, "required": 1 }
  ]
}
```
{% /visual %}

### 役割の異なる層を順に並べる

{% visual engine="article-visual" version="2" alt="データ公開の3層。取り込み層、変換層、公開層の順に積み上がる。色ではなく記載順が関係を表す。" %}
```json
{
  "type": "layers",
  "title": "データ公開の層",
  "layers": [
    {
      "label": "取り込み層",
      "detail": "外部データを検証して受け取る",
      "items": [{ "label": "受信" }, { "label": "スキーマ検証" }]
    },
    {
      "label": "変換層",
      "detail": "正規化と集計を行う",
      "items": [{ "label": "クレンジング" }, { "label": "集計" }]
    },
    {
      "label": "公開層",
      "detail": "利用者向けに配信する",
      "items": [{ "label": "API" }, { "label": "ダッシュボード" }]
    }
  ]
}
```
{% /visual %}

### 段階評価のヒートマップ

低・中・高のような順序付きの評価を並べます。評価がないセルは欠損として表示します。

{% visual engine="article-visual" version="2" alt="Illustrative comparison" %}
```json
{
  "type": "heatmap",
  "title": "Illustrative comparison",
  "rows": [
    {
      "id": "a",
      "label": "A"
    },
    {
      "id": "b",
      "label": "B"
    }
  ],
  "columns": [
    {
      "id": "p",
      "label": "Price"
    },
    {
      "id": "q",
      "label": "Quality"
    }
  ],
  "scale": {
    "kind": "ordinal",
    "values": [
      "Low",
      "Medium",
      "High"
    ]
  },
  "cells": [
    {
      "row": "a",
      "column": "p",
      "value": "Low"
    },
    {
      "row": "a",
      "column": "q",
      "value": "High"
    },
    {
      "row": "b",
      "column": "p",
      "value": "Medium"
    },
    {
      "row": "b",
      "column": "q",
      "value": null
    }
  ]
}
```
{% /visual %}

### 数値のヒートマップ

0〜100 の共通尺度で数値を比較します。欠損値のセルは 0 と区別できます。

{% visual engine="article-visual" version="2" alt="地域と時間帯別の混雑度。数値は0から100。東京の昼は欠損で、ゼロではない。" %}
```json
{
  "type": "heatmap",
  "title": "時間帯別の混雑度",
  "caption": "値は混雑度で、0から100の数値。欠損はゼロではない。",
  "rows": [
    { "id": "hokkaido", "label": "北海道" },
    { "id": "tokyo", "label": "東京" },
    { "id": "osaka", "label": "大阪" }
  ],
  "columns": [
    { "id": "morning", "label": "朝" },
    { "id": "noon", "label": "昼" },
    { "id": "night", "label": "夜" }
  ],
  "cells": [
    { "row": "hokkaido", "column": "morning", "value": 20 },
    { "row": "hokkaido", "column": "noon", "value": 35 },
    { "row": "hokkaido", "column": "night", "value": 15 },
    { "row": "tokyo", "column": "morning", "value": 85 },
    { "row": "tokyo", "column": "noon", "value": null },
    { "row": "tokyo", "column": "night", "value": 70 },
    { "row": "osaka", "column": "morning", "value": 60 },
    { "row": "osaka", "column": "noon", "value": 55 },
    { "row": "osaka", "column": "night", "value": 45 }
  ],
  "scale": { "kind": "numeric", "min": 0, "max": 100 }
}
```
{% /visual %}

### 内訳の中にさらに内訳がある構成

{% visual engine="article-visual" version="2" alt="Allocation" %}
```json
{
  "type": "decomposition",
  "title": "Allocation",
  "mode": "quantitative",
  "unit": "units",
  "total": {
    "label": "Total",
    "value": 100
  },
  "parts": [
    {
      "label": "First",
      "value": 40
    },
    {
      "label": "Second",
      "value": 60,
      "children": [
        {
          "label": "A",
          "value": 20
        },
        {
          "label": "B",
          "value": 40
        }
      ]
    }
  ]
}
```
{% /visual %}

## Graphics の作図

### 自由な図形と自動配置

{% graphics version="1" alt="Basic shapes and automatic layouts" %}
```json
{
  "title": "Composable primitives",
  "viewBox": [
    0,
    0,
    360,
    240
  ],
  "elements": [
    {
      "type": "group",
      "x": 10,
      "y": 10,
      "children": [
        {
          "type": "rect",
          "id": "a",
          "width": 100,
          "height": 44,
          "radius": 6,
          "tone": "primary"
        },
        {
          "type": "text",
          "x": 50,
          "y": 26,
          "align": "center",
          "text": "Input"
        }
      ]
    },
    {
      "type": "group",
      "x": 235,
      "y": 10,
      "children": [
        {
          "type": "rect",
          "id": "b",
          "width": 100,
          "height": 44,
          "radius": 6,
          "tone": "success"
        },
        {
          "type": "text",
          "x": 50,
          "y": 26,
          "align": "center",
          "text": "Output"
        }
      ]
    },
    {
      "type": "arrow",
      "from": "a",
      "to": "b",
      "label": "Transform"
    },
    {
      "type": "row",
      "x": 20,
      "y": 80,
      "gap": 20,
      "children": [
        {
          "type": "circle",
          "cx": 20,
          "cy": 20,
          "r": 20,
          "tone": "accent"
        },
        {
          "type": "rect",
          "width": 60,
          "height": 40,
          "tone": "warning"
        },
        {
          "type": "stack",
          "children": [
            {
              "type": "rect",
              "width": 60,
              "height": 40
            },
            {
              "type": "text",
              "text": "Stack",
              "y": 14
            }
          ]
        }
      ]
    },
    {
      "type": "column",
      "x": 250,
      "y": 80,
      "gap": 4,
      "children": [
        {
          "type": "rect",
          "width": 70,
          "height": 12
        },
        {
          "type": "rect",
          "width": 70,
          "height": 12
        }
      ]
    },
    {
      "type": "grid",
      "x": 250,
      "y": 125,
      "columns": 2,
      "gap": 4,
      "children": [
        {
          "type": "rect",
          "width": 30,
          "height": 15,
          "tone": "muted"
        },
        {
          "type": "rect",
          "width": 30,
          "height": 15,
          "tone": "muted"
        },
        {
          "type": "rect",
          "width": 30,
          "height": 15,
          "tone": "muted"
        },
        {
          "type": "rect",
          "width": 30,
          "height": 15,
          "tone": "muted"
        }
      ]
    },
    {
      "type": "line",
      "x1": 20,
      "y1": 150,
      "x2": 140,
      "y2": 150,
      "dash": [
        5,
        3
      ]
    },
    {
      "type": "path",
      "tone": "primary",
      "commands": [
        [
          "M",
          20,
          200
        ],
        [
          "Q",
          80,
          150,
          140,
          200
        ]
      ]
    },
    {
      "type": "axis",
      "x": 165,
      "y": 200,
      "length": 160,
      "orientation": "horizontal",
      "domain": [
        0,
        100
      ],
      "unit": "units"
    }
  ]
}
```
{% /graphics %}

## Model の入力と再計算

### 価格を変えたときの需要と売上

{% model version="1" alt="Price elasticity (illustrative)" %}
```json
{
  "title": "Price elasticity (illustrative)",
  "parameters": [
    {
      "id": "factor",
      "label": "Price reduction factor",
      "default": 2,
      "min": 1,
      "max": 10,
      "step": 1
    },
    {
      "id": "elasticity",
      "label": "Elasticity",
      "default": 1.5,
      "min": 0,
      "max": 3,
      "step": 0.1
    }
  ],
  "computed": {
    "quantity": "factor^elasticity",
    "revenue": "factor^(elasticity-1)"
  },
  "outputs": [
    {
      "type": "metric",
      "label": "Quantity multiplier",
      "value": "quantity",
      "format": {
        "decimals": 2
      }
    },
    {
      "type": "metric",
      "label": "Revenue multiplier",
      "value": "revenue",
      "format": {
        "decimals": 2
      }
    },
    {
      "type": "curve",
      "parameter": "factor",
      "series": [
        {
          "label": "Revenue",
          "value": "revenue"
        }
      ],
      "samples": 40
    }
  ]
}
```
{% /model %}

### 工程能力を変えたときの生産量

入力から工程ごとの能力と全体の生産量を再計算します。

{% model version="1" alt="Production bottleneck" %}
```json
{
  "title": "Production bottleneck",
  "parameters": [
    {
      "id": "produce",
      "label": "Production",
      "default": 100,
      "min": 0,
      "max": 200,
      "step": 10
    },
    {
      "id": "check",
      "label": "Verification",
      "default": 20,
      "min": 0,
      "max": 200,
      "step": 10
    },
    {
      "id": "deliver",
      "label": "Delivery",
      "default": 60,
      "min": 0,
      "max": 200,
      "step": 10
    }
  ],
  "computed": {
    "output": "min(produce,check,deliver)"
  },
  "outputs": [
    {
      "type": "bar",
      "labels": [
        "Production",
        "Verification",
        "Delivery",
        "Output"
      ],
      "values": [
        "produce",
        "check",
        "deliver",
        "output"
      ]
    },
    {
      "type": "metric",
      "label": "Output",
      "value": "output",
      "format": {
        "decimals": 0
      }
    }
  ]
}
```
{% /model %}

### 失敗ゼロで必要な試行回数

{% model version="1" alt="Zero-failure test count (independent trials)" %}
```json
{
  "title": "Zero-failure test count (independent trials)",
  "caption": "Illustrative independent Bernoulli trials with 95% one-sided confidence; not a regulatory threshold.",
  "parameters": [
    {
      "id": "risk",
      "label": "Target probability",
      "default": 0.001,
      "min": 0.001,
      "max": 0.02,
      "step": 0.001
    }
  ],
  "computed": {
    "trials": "ceil(log(0.05)/log(1-risk))"
  },
  "outputs": [
    {
      "type": "metric",
      "label": "Trials",
      "value": "trials",
      "format": {
        "decimals": 0
      }
    },
    {
      "type": "curve",
      "parameter": "risk",
      "series": [
        {
          "label": "Trials",
          "value": "trials"
        }
      ],
      "samples": 80
    }
  ]
}
```
{% /model %}

### 収入の配分を変えたときの内訳

{% model version="1" alt="Income allocation" %}
```json
{
  "title": "Income allocation",
  "caption": "Illustrative fixed total; equal labor income per person.",
  "parameters": [
    {
      "id": "total",
      "label": "Total",
      "default": 200,
      "min": 100,
      "max": 500,
      "step": 10
    },
    {
      "id": "labor",
      "label": "Labor share",
      "default": 0.3,
      "min": 0,
      "max": 1,
      "step": 0.05
    },
    {
      "id": "ownership",
      "label": "Capital income share of 90%",
      "default": 0.2,
      "min": 0,
      "max": 0.9,
      "step": 0.05
    }
  ],
  "computed": {
    "majority": "total*(0.9*labor+ownership*(1-labor))",
    "minority": "total-majority",
    "ratio": "(minority/10)/(majority/90)"
  },
  "outputs": [
    {
      "type": "stackedBar",
      "labels": [
        "90%",
        "10%"
      ],
      "values": [
        "majority",
        "minority"
      ],
      "normalize": true
    },
    {
      "type": "metric",
      "label": "Mean income ratio",
      "value": "ratio",
      "format": {
        "decimals": 2
      }
    },
    {
      "type": "table",
      "columns": [
        "Income"
      ],
      "rows": [
        {
          "label": "90%",
          "values": [
            "majority"
          ]
        },
        {
          "label": "10%",
          "values": [
            "minority"
          ]
        }
      ]
    }
  ]
}
```
{% /model %}

### 私的便益と社会的便益の比較

{% model version="1" alt="Social vs private benefit" %}
```json
{
  "title": "Social vs private benefit",
  "parameters": [
    {
      "id": "cost",
      "label": "Cost",
      "default": 100,
      "min": 10,
      "max": 300,
      "step": 10
    },
    {
      "id": "benefit",
      "label": "Social benefit",
      "default": 400,
      "min": 100,
      "max": 1000,
      "step": 50
    },
    {
      "id": "capture",
      "label": "Capture rate",
      "default": 0.1,
      "min": 0,
      "max": 1,
      "step": 0.05
    }
  ],
  "computed": {
    "social": "benefit-cost",
    "privateNet": "benefit*capture-cost"
  },
  "outputs": [
    {
      "type": "bar",
      "labels": [
        "Social net",
        "Private net"
      ],
      "values": [
        "social",
        "privateNet"
      ]
    },
    {
      "type": "metric",
      "label": "Private net",
      "value": "privateNet",
      "format": {
        "decimals": 0
      }
    }
  ]
}
```
{% /model %}

### 複利の伸び方を条件別に比較する

{% model version="1" alt="Compound growth" %}
```json
{
  "title": "Compound growth",
  "parameters": [
    {
      "id": "capital",
      "label": "Initial capital",
      "default": 100,
      "min": 10,
      "max": 500,
      "step": 10
    },
    {
      "id": "rate",
      "label": "Annual return",
      "default": 0.05,
      "min": 0,
      "max": 0.2,
      "step": 0.01
    },
    {
      "id": "years",
      "label": "Years",
      "default": 10,
      "min": 0,
      "max": 30,
      "step": 1
    }
  ],
  "computed": {
    "wealth": "capital*(1+rate)^years"
  },
  "outputs": [
    {
      "type": "metric",
      "label": "Final capital",
      "value": "wealth",
      "format": {
        "decimals": 2
      }
    },
    {
      "type": "curve",
      "parameter": "years",
      "series": [
        {
          "label": "Capital",
          "value": "wealth"
        }
      ],
      "samples": 31
    }
  ]
}
```
{% /model %}
