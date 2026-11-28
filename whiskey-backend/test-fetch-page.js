import { strict as assert } from "node:assert";

const BASE = "http://127.0.0.1:3002";

const tests = [
  {
    // The CISA root is a landing page, not an article. The backend rejects it
    // as a non-article page (HTTP 422) instead of returning its navigation
    // chrome as if it were story content.
    name: "Approved landing page is rejected as a non-article",
    url: `${BASE}/api/fetch-page?url=${encodeURIComponent("https://www.cisa.gov/")}`,
    expectedStatus: 422,
  },
  {
    name: "Approved article page can be retrieved",
    url: `${BASE}/api/fetch-page?url=${encodeURIComponent("https://www.cisa.gov/news-events/cybersecurity-advisories/aa26-281a")}`,
    expectedStatus: 200,
  },
  {
    name: "Unapproved domain is rejected",
    url: `${BASE}/api/fetch-page?url=${encodeURIComponent("https://example.com/")}`,
    expectedStatus: 403,
  },
  {
    name: "Plain HTTP URL is rejected",
    url: `${BASE}/api/fetch-page?url=${encodeURIComponent("http://www.cisa.gov/")}`,
    expectedStatus: 403,
  },
  {
    name: "Missing URL is handled",
    url: `${BASE}/api/fetch-page`,
    expectedStatus: 400,
  },
];

const results = [];

for (const test of tests) {
  try {
    const response = await fetch(test.url, {
      signal: AbortSignal.timeout(20000),
    });

    const passed = response.status === test.expectedStatus;

    results.push({
      name: test.name,
      passed,
      expected: test.expectedStatus,
      actual: response.status,
    });

    await response.body?.cancel();
  } catch (error) {
    results.push({
      name: test.name,
      passed: false,
      error: error.message,
    });
  }
}

console.log("\nWHISKEY — PAGE RETRIEVAL TESTS\n");

for (const result of results) {
  console.log(
    `${result.passed ? "PASS" : "FAIL"}  ${result.name}` +
      (result.error
        ? ` — ${result.error}`
        : ` (expected ${result.expected}, received ${result.actual})`)
  );
}

const failed = results.filter((result) => !result.passed).length;

console.log(`\nPassed: ${results.length - failed} | Failed: ${failed} | Total: ${results.length}`);

assert.equal(failed, 0, "One or more page retrieval tests failed.");