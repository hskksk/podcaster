import assert from "node:assert/strict";
import { test } from "node:test";
import { includeKnowledgeNotes, knowledgeSparsePaths } from "./content-paths.ts";

test("public builds omit notes unless KNOWLEDGE_INCLUDE_NOTES=1", () => {
  assert.equal(includeKnowledgeNotes({}), false);
  assert.equal(includeKnowledgeNotes({ KNOWLEDGE_INCLUDE_NOTES: "0" }), false);
  assert.equal(includeKnowledgeNotes({ KNOWLEDGE_INCLUDE_NOTES: "1" }), true);
  assert.deepEqual(knowledgeSparsePaths({}), ["content", "styles"]);
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_INCLUDE_NOTES: "0" }), ["content", "styles"]);
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_INCLUDE_NOTES: "1" }), [
    "content",
    "styles",
    "notes",
  ]);
});

test("KNOWLEDGE_SPARSE_PATHS replaces the default list", () => {
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_SPARSE_PATHS: "content/blog, styles" }), [
    "content/blog",
    "styles",
  ]);
});
