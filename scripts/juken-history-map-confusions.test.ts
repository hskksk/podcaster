import assert from "node:assert/strict";
import { test } from "node:test";
import { buildConfusionIndex, confusionQuizOptions, parseConfusions } from "../apps/web/lib/juken/history-map/confusions";

test("parseConfusions accepts a minimal valid pair", () => {
  const { pairs, errors } = parseConfusions(
    [
      {
        id: "sample",
        termA: "A",
        termB: "B",
        distinction: "ちがい",
        hint: "ヒント",
        events: ["保元の乱"],
        eventA: "保元の乱",
        eventB: "平治の乱",
      },
    ],
    ["保元の乱", "平治の乱"],
  );
  assert.equal(errors.length, 0);
  assert.equal(pairs.length, 1);
  const index = buildConfusionIndex(pairs);
  assert.equal(confusionQuizOptions("保元の乱", "t", index, "保元の乱").includes("B"), true);
});

test("parseConfusions rejects unknown event titles", () => {
  const { errors } = parseConfusions(
    [{ id: "x", termA: "A", termB: "B", distinction: "d", hint: "h", events: ["ない出来事"] }],
    ["保元の乱"],
  );
  assert.ok(errors.some((e) => e.includes("no event titled")));
});