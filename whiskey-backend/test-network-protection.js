import { strict as assert } from "node:assert";
import { isPublicIPAddress, normalizeArticleUrl, parseHttpsUrl, resolvePublicAddresses, UnsafeUrlError } from "./url-security.js";

const tests = [
  ["Public IPv4", "8.8.8.8", true],
  ["Loopback IPv4", "127.0.0.1", false],
  ["Private IPv4", "192.168.1.1", false],
  ["Private IPv4 range", "10.0.0.1", false],
  ["Link-local IPv4", "169.254.1.1", false],
  ["Cloud metadata IPv4", "169.254.169.254", false],
  ["Carrier-grade NAT IPv4", "100.64.0.1", false],
  ["Documentation IPv4", "192.0.2.1", false],
  ["Loopback IPv6", "::1", false],
  ["Private IPv6", "fc00::1", false],
  ["IPv4-mapped private IPv6", "::ffff:192.168.1.1", false],
  ["Public IPv6", "2606:4700:4700::1111", true],
  ["Invalid address", "not-an-ip", false],
];

const results = [];
async function test(name, check) {
  try {
    await check();
    results.push({ name, status: "PASS" });
  } catch (error) {
    results.push({ name, status: "FAIL", detail: error.message });
  }
}

for (const [name, address, expected] of tests) {
  await test(name, () => assert.equal(isPublicIPAddress(address), expected));
}

await test("Only HTTPS accepted", () => assert.throws(() => parseHttpsUrl("http://example.com/article"), UnsafeUrlError));
await test("Nonstandard HTTPS port rejected", () => assert.throws(() => parseHttpsUrl("https://example.com:8443/article"), UnsafeUrlError));
await test("Embedded credentials rejected", () => assert.throws(() => parseHttpsUrl("https://user:pass@example.com/article"), UnsafeUrlError));
await test("Unsupported schemes rejected", () => assert.throws(() => parseHttpsUrl("file:///etc/passwd"), UnsafeUrlError));
await test("Public external HTTPS domains are valid manual targets", () => assert.equal(parseHttpsUrl("https://news.example/article").hostname, "news.example"));
await test("Tracking values removed while article query is retained", () => {
  assert.equal(normalizeArticleUrl("https://NEWS.example/story/?article=42&utm_source=mail#section"), "https://news.example/story?article=42");
});
await test("Localhost DNS resolves only to blocked addresses", async () => {
  await assert.rejects(resolvePublicAddresses("localhost"), UnsafeUrlError);
});

const failed = results.filter((result) => result.status === "FAIL");
console.log("\nWHISKEY — URL SECURITY CHECK\n");
for (const result of results) {
  console.log(`${result.status}  ${result.name}${result.detail ? ` — ${result.detail}` : ""}`);
}
console.log(`\nPassed: ${results.length - failed.length} | Failed: ${failed.length} | Total: ${results.length}`);
if (failed.length) process.exitCode = 1;

