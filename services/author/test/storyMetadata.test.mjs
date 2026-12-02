import assert from "node:assert/strict";
import test from "node:test";
import { estimateReadingMinutes, parseStoryStatus, parseStoryTags } from "../dist/utils/storyMetadata.js";
import { sanitizeStoryHtml } from "../dist/utils/sanitizeStoryHtml.js";

test("tags are normalized, deduplicated, and capped", () => {
  assert.deepEqual(parseStoryTags(" Books, slow   living, books, , creativity "), ["Books", "slow living", "creativity"]);
  assert.equal(parseStoryTags(Array.from({ length: 12 }, (_, index) => `tag-${index}`)).length, 8);
});

test("draft/published status accepts only supported author states", () => {
  assert.equal(parseStoryStatus(undefined), "published");
  assert.equal(parseStoryStatus("draft"), "draft");
  assert.equal(parseStoryStatus("hidden"), undefined);
});

test("reading time estimates words after stripping HTML", () => {
  assert.equal(estimateReadingMinutes("<p>one two three</p>"), 1);
  assert.equal(estimateReadingMinutes(`<p>${Array.from({ length: 401 }, () => "word").join(" ")}</p>`), 3);
});

test("story HTML removes scripts, event handlers, and unsafe URL schemes", () => {
  const result = sanitizeStoryHtml('<p onclick="steal()">Hello <script>alert(1)</script><a href="javascript:alert(1)">link</a></p>');
  assert.equal(result.includes("<script>"), false);
  assert.equal(result.includes("onclick"), false);
  assert.equal(result.includes("javascript:"), false);
  assert.match(result, /Hello/);
});
