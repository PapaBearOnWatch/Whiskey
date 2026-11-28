import { Agent, fetch as undiciFetch } from "undici";
import { resolvePublicAddresses } from "./url-security.js";

const safeAgent = new Agent({
  pipelining: true,
  connect: {
    lookup(hostname, options, callback) {
      resolvePublicAddresses(hostname).then((addresses) => {
        if (options.all) {
          callback(null, addresses);
        } else {
          callback(
            null,
            addresses[0].address,
            addresses[0].family
          );
        }
      }).catch(callback);
    }
  }
});

const BROWSER_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const URLs_TO_TEST = [
  "https://www.cisa.gov/cybersecurity-advisories/all.xml",
  "https://consumer.ftc.gov/consumer-alerts",
  "https://www.aarp.org/money/scams-fraud/",
  "https://www.fbi.gov/feeds/fbi-in-the-news/@@rss.xml",
  "https://www.fcc.gov/consumers/guides",
  "https://www.bbb.org/all/scamstudies",
  "https://cybersecuritynews.com/hackers-hide-marsalek-malware/"
];

async function testUrl(url, headers = {}) {
  console.log(`Testing: ${url} | Headers: ${JSON.stringify(headers)}`);
  try {
    const response = await undiciFetch(url, {
      headers: {
        ...headers,
        "User-Agent": BROWSER_USER_AGENT,
      },
      
    });
    console.log(`Status: ${response.status} ${response.statusText}`);
    if (!response.ok) {
      console.error(`Request failed with status ${response.status}`);
    }
  } catch (error) {
    console.error(`Error fetching ${url}:`, error);
    if (error.message.includes("NGHTTP2_PROTOCOL_ERROR")) {
      console.error("!!! REPRODUCED: NGHTTP2_PROTOCOL_ERROR !!!");
    }
  }
  console.log("--------------------------------------------");
}

async function runTests() {
  // Case 1: Normal
  console.log("--- CASE 1: NORMAL ---");
  for (const url of URLs_TO_TEST) {
    await testUrl(url);
  }

  // Case 2: Connection header (Forbidden in HTTP/2)
  console.log("--- CASE 2: CONNECTION HEADER ---");
  for (const url of URLs_TO_TEST) {
    await testUrl(url, { "Connection": "keep-alive" });
  }

  // Case 3: Header with space (Forbidden in HTTP/2)
  console.log("--- CASE 3: HEADER WITH SPACE ---");
  for (const url of URLs_TO_TEST) {
    await testUrl(url, { "X-Forbidden": "Value With Space" });
  }
}

runTests().catch(console.error);
