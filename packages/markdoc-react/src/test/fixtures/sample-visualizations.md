# Declarative visualizations

All numbers are illustrative; these fixtures are not factual claims.

## Example 1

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

## Example 2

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

## Example 3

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

## Example 4

{% visual engine="article-visual" version="1" alt="Two approaches" %}
```json
{
  "type": "comparison",
  "title": "Two approaches",
  "sides": [
    {
      "label": "A"
    },
    {
      "label": "B"
    }
  ],
  "rows": [
    {
      "axis": "Setup",
      "cells": [
        {
          "label": "Manual"
        },
        {
          "label": "Automatic"
        }
      ]
    },
    {
      "axis": "Maintenance",
      "cells": [
        {
          "label": "Local"
        },
        {
          "label": "Shared"
        }
      ]
    }
  ]
}
```
{% /visual %}

## Example 5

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

## Example 6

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

## Example 7

{% visual engine="article-visual" version="1" alt="Dependency" %}
```json
{
  "type": "flow",
  "title": "Dependency",
  "nodes": [
    {
      "id": "a",
      "label": "Input"
    },
    {
      "id": "b",
      "label": "Check"
    },
    {
      "id": "c",
      "label": "Output"
    }
  ],
  "edges": [
    {
      "from": "a",
      "to": "b"
    },
    {
      "from": "b",
      "to": "c"
    }
  ]
}
```
{% /visual %}

## Example 8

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

## Example 9

{% visual engine="article-visual" version="1" alt="Illustrative quantities" %}
```json
{
  "type": "chart",
  "title": "Illustrative quantities",
  "variant": "bar",
  "unit": "items",
  "values": [
    {
      "label": "A",
      "value": 12
    },
    {
      "label": "B",
      "value": 25
    }
  ]
}
```
{% /visual %}

## Example 10

{% visual engine="article-visual" version="2" alt="Feedback" %}
```json
{
  "type": "cycle",
  "title": "Feedback",
  "nodes": [
    {
      "id": "a",
      "label": "Use"
    },
    {
      "id": "b",
      "label": "Learning"
    },
    {
      "id": "c",
      "label": "Quality"
    }
  ],
  "edges": [
    {
      "from": "a",
      "to": "b",
      "polarity": "+"
    },
    {
      "from": "b",
      "to": "c",
      "polarity": "+"
    },
    {
      "from": "c",
      "to": "a",
      "polarity": "+"
    }
  ]
}
```
{% /visual %}

## Example 11

{% visual engine="article-visual" version="2" alt="Illustrative distributions" %}
```json
{
  "type": "distribution",
  "title": "Illustrative distributions",
  "axisLabel": "Score",
  "basis": "illustrative",
  "series": [
    {
      "label": "Before",
      "points": [
        {
          "value": 0,
          "density": 0
        },
        {
          "value": 1,
          "density": 1
        },
        {
          "value": 2,
          "density": 0
        }
      ]
    },
    {
      "label": "After",
      "points": [
        {
          "value": 1,
          "density": 0
        },
        {
          "value": 2,
          "density": 1
        },
        {
          "value": 3,
          "density": 0
        }
      ]
    }
  ]
}
```
{% /visual %}

## Example 12

{% visual engine="article-visual" version="2" alt="Capacity" %}
```json
{
  "type": "bottleneck",
  "title": "Capacity",
  "unit": "items/hour",
  "stages": [
    {
      "id": "a",
      "label": "Production",
      "capacity": 100,
      "required": 1
    },
    {
      "id": "b",
      "label": "Check",
      "capacity": 20,
      "required": 1
    },
    {
      "id": "c",
      "label": "Delivery",
      "capacity": 60,
      "required": 1
    }
  ]
}
```
{% /visual %}

## Example 13

{% visual engine="article-visual" version="2" alt="Technology stack" %}
```json
{
  "type": "layers",
  "title": "Technology stack",
  "layers": [
    {
      "label": "Application",
      "items": [
        {
          "label": "UI"
        },
        {
          "label": "API"
        }
      ]
    },
    {
      "label": "Infrastructure",
      "items": [
        {
          "label": "Compute"
        },
        {
          "label": "Storage"
        }
      ]
    }
  ]
}
```
{% /visual %}

## Example 14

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

## Example 15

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

## Example 16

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

## Example 17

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

## Example 18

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

## Example 19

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

## Example 20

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

## Example 21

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

## Example 22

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
