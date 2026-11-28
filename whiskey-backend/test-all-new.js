import assert from "node:assert/strict";

const BASE_URL = "http://127.0.0.1:3002";

const tests = [];

function test(name, fn) {
  tests.push({ name, fn });
}

async function request(path, options = {}) {
  return fetch(`${BASE_URL}${path}`, {
    ...options,
    signal: AbortSignal.timeout(20000),
  });
}

test("Health endpoint responds successfully", async () => {
  const response = await request("/api/health");

  assert.equal(response.status, 200);

  const body = await response.json();
  assert.equal(body.status, "ok");
});

test("Missing URL is rejected", async () => {
  const response = await request("/api/fetch-page");

  assert.equal(response.status, 400);
});

test("Unapproved domain is rejected", async () => {
  const response = await request(
    "/api/fetch-page?url=" +
      encodeURIComponent("https://example.com/"),
  );

  assert.equal(response.status, 403);
});

test("Plain HTTP URL is rejected", async () => {
  const response = await request(
    "/api/fetch-page?url=" +
      encodeURIComponent("http://www.cisa.gov/"),
  );

  assert.equal(response.status, 403);
});

test("URL with embedded credentials is rejected", async () => {
  const response = await request(
    "/api/fetch-page?url=" +
      encodeURIComponent("https://user:password@www.cisa.gov/"),
  );

  assert.equal(response.status, 403);
});

test("Loopback IP URL is rejected", async () => {
  const response = await request(
    "/api/fetch-page?url=" +
      encodeURIComponent("https://127.0.0.1/"),
  );

  assert.equal(response.status, 403);
});

test("Unknown route returns 404", async () => {
  const response = await request("/this-route-does-not-exist");

  assert.equal(response.status, 404);
});

test("Unsupported method is rejected", async () => {
  const response = await request("/api/fetch-page", {
    method: "POST",
  });

  assert.ok(
    [400, 404, 405].includes(response.status),
    `Unexpected response status: ${response.status}`,
  );
});

async function main() {
  console.log("\nWHISKEY — CONSOLIDATED BACKEND CHECK");
  console.log("====================================\n");

  let passed = 0;
  let failed = 0;

  for (const item of tests) {
    try {
      await item.fn();
      passed++;
      console.log(`PASS  ${item.name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL  ${item.name}`);
      console.log(`      ${error.message}`);
    }
  }

  console.log("\n====================================");
  console.log(`Total: ${tests.length}`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);

  if (failed > 0) {
    process.exitCode = 1;
  } else {
    console.log("\nAll checks passed.");
  }
}

main();