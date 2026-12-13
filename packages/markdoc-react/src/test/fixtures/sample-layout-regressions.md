# Article Visual layout regression gallery

同じ内容を本文幅と狭い表示幅で確認するためのサンプル。

## 分岐・合流と階層を飛び越える接続

{% visual engine="article-visual" version="1" alt="分岐・合流と階層を飛び越える接続" %}
```json
{
  "type": "flow",
  "title": "分岐・合流と階層を飛び越える接続",
  "nodes": [
    {
      "id": "source",
      "label": "入力情報"
    },
    {
      "id": "a",
      "label": "独立した審査プロセス",
      "detail": "長いラベルと補足の折り返し"
    },
    {
      "id": "b",
      "label": "自動処理"
    },
    {
      "id": "c",
      "label": "審査結果の確認"
    },
    {
      "id": "done",
      "label": "結果を確定する",
      "emphasis": true
    },
    {
      "id": "isolated",
      "label": "独立ノード"
    }
  ],
  "edges": [
    {
      "from": "source",
      "to": "a",
      "label": "要審査"
    },
    {
      "from": "source",
      "to": "b",
      "label": "自動化可能"
    },
    {
      "from": "a",
      "to": "c"
    },
    {
      "from": "b",
      "to": "done"
    },
    {
      "from": "c",
      "to": "done"
    },
    {
      "from": "source",
      "to": "done",
      "label": "既に確認済みの場合"
    }
  ]
}
```
{% /visual %}

## 4階層の構造と不均等な枝

{% visual engine="article-visual" version="1" alt="4階層の構造と不均等な枝" %}
```json
{
  "type": "hierarchy",
  "title": "4階層の構造と不均等な枝",
  "root": {
    "label": "全体",
    "children": [
      {
        "label": "第一の構成",
        "children": [
          {
            "label": "下位の構成",
            "children": [
              {
                "label": "第4階層の要素",
                "detail": "省略されないこと"
              }
            ]
          },
          {
            "label": "第二の下位要素"
          }
        ]
      },
      {
        "label": "もう一つの構成",
        "detail": "長い補足テキストにも対応"
      },
      {
        "label": "第三の構成"
      },
      {
        "label": "第四の構成"
      }
    ]
  }
}
```
{% /visual %}

## 双方向メッセージと自己処理

{% visual engine="article-visual" version="1" alt="双方向メッセージと自己処理" %}
```json
{
  "type": "interaction",
  "title": "双方向メッセージと自己処理",
  "actors": [
    {
      "id": "a",
      "label": "長い名前を持つクライアント"
    },
    {
      "id": "b",
      "label": "業務サービス"
    },
    {
      "id": "c",
      "label": "外部システム"
    }
  ],
  "steps": [
    {
      "from": "a",
      "to": "b",
      "label": "かなり長いメッセージを送信しても隣のレーンに重ならない"
    },
    {
      "from": "b",
      "to": "b",
      "label": "内部処理と入力検証"
    },
    {
      "from": "b",
      "to": "c",
      "label": "外部問い合わせ"
    },
    {
      "from": "c",
      "to": "a",
      "label": "結果を返す"
    }
  ]
}
```
{% /visual %}

## 長い比較軸のレイアウト

{% visual engine="article-visual" version="1" alt="長い比較軸のレイアウト" %}
```json
{
  "type": "comparison",
  "title": "長い比較軸のレイアウト",
  "sides": [
    {
      "label": "現状の運用方法"
    },
    {
      "label": "変更後の運用方法"
    }
  ],
  "rows": [
    {
      "axis": "例外対応を含む作業の責任と権限",
      "cells": [
        {
          "label": "すべての作業を担当者が実施"
        },
        {
          "label": "人が例外対応を行う",
          "emphasis": true
        }
      ]
    },
    {
      "axis": "検証可能性と追跡可能性",
      "cells": [
        {
          "label": "個別の記録を参照"
        },
        {
          "label": "一貫した監査記録を保持"
        }
      ]
    }
  ]
}
```
{% /visual %}

## 長い工程の時系列

{% visual engine="article-visual" version="1" alt="長い工程の時系列" %}
```json
{
  "type": "sequence",
  "title": "長い工程の時系列",
  "mode": "timeline",
  "items": [
    {
      "label": "準備を整える",
      "detail": "補足説明も自然に折り返す"
    },
    {
      "label": "要求事項を確定する",
      "detail": "補足説明も自然に折り返す"
    },
    {
      "label": "複数の候補を比較する",
      "detail": "補足説明も自然に折り返す"
    },
    {
      "label": "検証を実施する",
      "detail": "補足説明も自然に折り返す"
    },
    {
      "label": "結果を評価する",
      "detail": "補足説明も自然に折り返す"
    },
    {
      "label": "運用へ移行する",
      "detail": "補足説明も自然に折り返す"
    }
  ]
}
```
{% /visual %}

## 多段階の手順

{% visual engine="article-visual" version="1" alt="多段階の手順" %}
```json
{
  "type": "sequence",
  "title": "多段階の手順",
  "mode": "steps",
  "items": [
    {
      "label": "要求の整理"
    },
    {
      "label": "構成の設計"
    },
    {
      "label": "詳細の実装"
    },
    {
      "label": "動作の検証"
    },
    {
      "label": "運用への反映"
    }
  ]
}
```
{% /visual %}

## 長い軸ラベルと不均等な四象限

{% visual engine="article-visual" version="1" alt="長い軸ラベルと不均等な四象限" %}
```json
{
  "type": "matrix",
  "title": "長い軸ラベルと不均等な四象限",
  "xAxis": {
    "low": "必要となる導入・運用コストが低い",
    "high": "必要となる導入・運用コストが高い"
  },
  "yAxis": {
    "low": "事業への影響が比較的小さい",
    "high": "事業への影響が非常に大きい"
  },
  "items": [
    {
      "label": "優先度が高い施策",
      "quadrant": "low-high",
      "detail": "長い説明も枠内で折り返す"
    },
    {
      "label": "大規模な変更",
      "quadrant": "high-high"
    },
    {
      "label": "小規模な改善",
      "quadrant": "low-low"
    },
    {
      "label": "補助施策",
      "quadrant": "low-low"
    }
  ]
}
```
{% /visual %}

## 五項目の均等配置

{% visual engine="article-visual" version="1" alt="五項目の均等配置" %}
```json
{
  "type": "cards",
  "title": "五項目の均等配置",
  "items": [
    {
      "label": "構成要素 1",
      "detail": "長い説明と短い説明を混在させる"
    },
    {
      "label": "構成要素 2",
      "detail": "長い説明と短い説明を混在させる"
    },
    {
      "label": "構成要素 3",
      "detail": "長い説明と短い説明を混在させる"
    },
    {
      "label": "構成要素 4",
      "detail": "長い説明と短い説明を混在させる"
    },
    {
      "label": "構成要素 5",
      "detail": "長い説明と短い説明を混在させる"
    }
  ]
}
```
{% /visual %}
