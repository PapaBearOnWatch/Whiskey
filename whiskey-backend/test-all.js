import { strict as assert } from "node:assert";
import { readFile, writeFile } from "node:fs/promises";

const BASE = "http://127.0.0.1:3002";
const CACHE_FILE = new URL("./research-cache.json", import.meta.url);
const CACHE_SEED_FILE = new URL("./research-cache.seed.json", import.meta.url);
const results = [];

// The working cache is gitignored. On a fresh clone it may not exist yet, so
// fall back to the tracked seed for the backup/restore this suite performs.
async function readCacheOrSeed() {
  try {
    return await readFile(CACHE_FILE);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    return readFile(CACHE_SEED_FILE);
  }
}

async function test(name, check) {
  try {
    await check();
    results.push({ name, status: "PASS", detail: "" });
  } catch (error) {
    results.push({
      name,
      status: "FAIL",
      detail: error.message
    });
  }
}

async function requestPage(url) {
  return fetch(
    `${BASE}/api/fetch-page?url=${encodeURIComponent(url)}`,
    { signal: AbortSignal.timeout(20000) }
  );
}

console.log("\nWHISKEY — GENERAL BACKEND CHECK\n");

await test("Backend health", async () => {
  const response = await fetch(`${BASE}/api/health`);
  assert.equal(response.status, 200, "Health endpoint should return HTTP 200");

  const body = await response.json();
  assert.equal(body.status, "ok", "Health status should be ok");
});

await test("Saved-article search returns approved source URLs", async () => {
  const response = await fetch(`${BASE}/api/search?q=${encodeURIComponent("Medicare scams")}`);
  assert.equal(response.status, 200, "Search should return HTTP 200");
  const body = await response.json();
  assert.ok(body.searchedCount > 0, "Search should report the size of the saved library");
  assert.ok(body.resultCount > 0, "A known query should find saved articles");
  assert.ok(body.results.every((story) => ["cisa.gov", "ftc.gov", "aarp.org", "fbi.gov", "fcc.gov", "bbb.org"].some((domain) => {
    const hostname = new URL(story.url).hostname.toLowerCase();
    return hostname === domain || hostname.endsWith(`.${domain}`);
  })), "Search results must remain inside the approved source list");
});

await test("Approved article URL returns readable text", async () => {
  const response = await requestPage("https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-281a");
  assert.equal(response.status, 200, "CISA article page should return HTTP 200");

  const body = await response.json();
  assert.equal(body.accessible, true, "CISA article page should be accessible");
  assert.ok(body.textLength >= 800, "Article text should be long enough to be a real article");
});

await test("Landing page rejected instead of article", async () => {
  const response = await requestPage("https://www.fbi.gov/news/stories");
  assert.equal(response.status, 422, "Generic landing pages should be rejected as non-article pages");
});

await test("Unapproved domain rejected", async () => {
  const response = await requestPage("https://example.com/");
  assert.equal(response.status, 403, "Unapproved domain should return HTTP 403");
});

await test("HTTP URL rejected", async () => {
  const response = await requestPage("http://www.cisa.gov/");
  assert.equal(response.status, 403, "HTTP URL should be rejected");
});

await test("Missing URL handled", async () => {
  const response = await fetch(`${BASE}/api/fetch-page`);
  assert.equal(response.status, 400, "Missing URL should return HTTP 400");
});

await test("Manual submission to loopback blocked without queue insertion", async () => {
  const cacheBefore = await fetch(`${BASE}/api/research-cache`).then((response) => response.json());
  const response = await fetch(`${BASE}/api/research-cache`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url: "https://127.0.0.1/article" })
  });
  assert.equal(response.status, 422, "Manual URL resolving to loopback should be rejected");

  const cacheAfter = await fetch(`${BASE}/api/research-cache`).then((cacheResponse) => cacheResponse.json());
  assert.equal(cacheAfter.stories.length, cacheBefore.stories.length, "Unsafe manual URL must not be added to the queue");
});

await test("Draft body persists separately, reloads, and cannot be silently overwritten", async () => {
  const originalCache = await readCacheOrSeed();
  try {
    const cache = await fetch(`${BASE}/api/research-cache`).then((response) => response.json());
    const story = cache.stories.find((item) => item.extractionStatus === "succeeded" && (item.sourceText || "").length >= 800 && !item.articleDraft);
    assert.ok(story, "A successfully extracted article without an existing draft is required");

    const articleDraft = "# Test draft headline\n\nThis is a persisted test draft. It remains in editorial review and is never published by this endpoint.";
    const saveResponse = await fetch(`${BASE}/api/research-draft`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: story.canonicalUrl || story.url,
        articleDraft,
        articleDraftTitle: "Test draft headline",
        draftStatus: "Pending human review",
        draftNotes: "Persistence integration test.",
        confirmOverwrite: false
      })
    });
    assert.equal(saveResponse.status, 200, "Draft save should succeed");

    const savedCache = await fetch(`${BASE}/api/research-cache`).then((response) => response.json());
    const savedStory = savedCache.stories.find((item) => item.url === story.url);
    assert.equal(savedStory.articleDraft, articleDraft, "Complete draft body should persist");
    assert.equal(savedStory.sourceText, story.sourceText, "Original source text should remain unchanged");
    assert.equal(savedStory.editorialStatus, "Pending human review", "Draft must remain in human review");

    const overwriteResponse = await fetch(`${BASE}/api/research-draft`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: story.canonicalUrl || story.url, articleDraft: "Unconfirmed replacement" })
    });
    assert.equal(overwriteResponse.status, 409, "Existing draft must not be overwritten implicitly");

    const sourceOnlyStory = cache.stories.find((item) => item.id !== story.id && item.extractionStatus === "succeeded" && (item.sourceText || "").length >= 800 && !item.articleDraft);
    assert.ok(sourceOnlyStory, "A second extracted story is required to verify notes without an article body");
    const statusResponse = await fetch(`${BASE}/api/research-draft`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: sourceOnlyStory.canonicalUrl || sourceOnlyStory.url,
        articleDraft: "",
        draftStatus: "Needs source verification",
        draftNotes: "Retrieval did not provide enough evidence; no article was generated."
      })
    });
    assert.equal(statusResponse.status, 200, "Verification-only status should save without an article body");
    const statusCache = await fetch(`${BASE}/api/research-cache`).then((response) => response.json());
    const statusStory = statusCache.stories.find((item) => item.url === sourceOnlyStory.url);
    assert.equal(statusStory.articleDraft || "", "", "A verification note must not fabricate an article body");
    assert.equal(statusStory.draftStatus, "Needs source verification", "Verification state should persist");
    assert.match(statusStory.draftNotes, /not provide enough evidence/);
  } finally {
    // Restore the working cache only if it existed; on a fresh clone the
    // backend materializes it from the seed, so the seed is left untouched.
    try {
      await writeFile(CACHE_FILE, originalCache);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
});

await test("Unknown route handled", async () => {
  const response = await fetch(`${BASE}/api/not-a-real-route`);
  assert.equal(response.status, 404, "Unknown route should return HTTP 404");
});

console.log("RESULTS");
console.log("-------");

for (const result of results) {
  console.log(
    `${result.status.padEnd(5)} ${result.name}` +
    (result.detail ? ` — ${result.detail}` : "")
  );
}

const passed = results.filter((result) => result.status === "PASS").length;
const failed = results.length - passed;

console.log("\n------------------------------");
console.log(`Passed: ${passed} | Failed: ${failed} | Total: ${results.length}`);
console.log("------------------------------\n");

if (failed > 0) {
  process.exitCode = 1;
}
