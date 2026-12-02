import assert from "node:assert/strict";
import { test } from "node:test";
import { channelEnabled } from "./blog-channels.ts";

const SOURCE = `---
title: 題
channels:
  site: true
  note: false
---
本文
`;

test("channels.site と channels.note を読む", () => {
  assert.equal(channelEnabled(SOURCE, "site"), true);
  assert.equal(channelEnabled(SOURCE, "note"), false);
  assert.equal(channelEnabled("本文だけ", "site"), false);
});
