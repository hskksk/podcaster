import assert from "node:assert/strict";
import { test } from "node:test";
import { includeKnowledgeGarden, isPrivateSurface, knowledgeSparsePaths, siteSurface } from "./content-paths.ts";

test("public builds omit the garden unless the include flag is set", () => {
  assert.equal(includeKnowledgeGarden({}), false);
  assert.equal(includeKnowledgeGarden({ KNOWLEDGE_INCLUDE_GARDEN: "0" }), false);
  assert.equal(includeKnowledgeGarden({ KNOWLEDGE_INCLUDE_NOTES: "0" }), false);
  assert.equal(includeKnowledgeGarden({ KNOWLEDGE_INCLUDE_GARDEN: "1" }), true);
  assert.equal(includeKnowledgeGarden({ KNOWLEDGE_INCLUDE_NOTES: "1" }), true);
  assert.deepEqual(knowledgeSparsePaths({}), ["content", "styles"]);
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_INCLUDE_GARDEN: "0" }), ["content", "styles"]);
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_INCLUDE_GARDEN: "1" }), [
    "content",
    "styles",
    "garden",
    "notes",
  ]);
});

test("SITE_SURFACE=private checkouts the garden and the note paste scripts", () => {
  assert.equal(siteSurface({}), "public");
  assert.equal(siteSurface({ SITE_SURFACE: "public" }), "public");
  assert.equal(siteSurface({ SITE_SURFACE: "nope" }), "public");
  assert.equal(isPrivateSurface({ SITE_SURFACE: "private" }), true);
  assert.deepEqual(knowledgeSparsePaths({ SITE_SURFACE: "private" }), [
    "content",
    "styles",
    "garden",
    "notes",
    "scripts/note",
  ]);
});

test("KNOWLEDGE_SPARSE_PATHS replaces the default list", () => {
  assert.deepEqual(knowledgeSparsePaths({ KNOWLEDGE_SPARSE_PATHS: "content/blog, styles" }), [
    "content/blog",
    "styles",
  ]);
});
