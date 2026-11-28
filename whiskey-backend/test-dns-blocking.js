import assert from "node:assert/strict";
import ipaddr from "ipaddr.js";

function isPublicIPAddress(address) {
  try {
    let parsed = ipaddr.parse(address);

    if (
      parsed.kind() === "ipv6" &&
      parsed.isIPv4MappedAddress()
    ) {
      parsed = parsed.toIPv4Address();
    }

    return parsed.range() === "unicast";
  } catch {
    return false;
  }
}

function validateDnsResults(addresses) {
  if (
    !addresses.length ||
    addresses.some(({ address }) => !isPublicIPAddress(address))
  ) {
    throw new Error(
      "Blocked: DNS returned a non-public IP address."
    );
  }

  return true;
}

console.log("Whiskey private-address DNS blocking tests\n");

const tests = [
  {
    name: "Public IPv4 address is accepted",
    run: () =>
      validateDnsResults([
        { address: "8.8.8.8", family: 4 },
      ]),
    expected: true,
  },
  {
    name: "Private IPv4 address is rejected",
    run: () =>
      validateDnsResults([
        { address: "192.168.1.10", family: 4 },
      ]),
    expected: false,
  },
  {
    name: "Loopback IPv4 address is rejected",
    run: () =>
      validateDnsResults([
        { address: "127.0.0.1", family: 4 },
      ]),
    expected: false,
  },
  {
    name: "Private IPv4 mixed with public IPv4 is rejected",
    run: () =>
      validateDnsResults([
        { address: "8.8.8.8", family: 4 },
        { address: "192.168.1.10", family: 4 },
      ]),
    expected: false,
  },
  {
    name: "Empty DNS results are rejected",
    run: () => validateDnsResults([]),
    expected: false,
  },
];

let failures = 0;

for (const test of tests) {
  let actual;

  try {
    test.run();
    actual = true;
  } catch {
    actual = false;
  }

  const passed = actual === test.expected;

  console.log(
    `${passed ? "PASS" : "FAIL"} ${test.name}`
  );

  if (!passed) failures++;
}

console.log(
  `\nPassed: ${tests.length - failures} | Failed: ${failures} | Total: ${tests.length}`
);

assert.equal(failures, 0, "One or more DNS blocking tests failed.");