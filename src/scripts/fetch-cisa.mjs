import { writeFile, mkdir } from "node:fs/promises";

const FEED_URL =
  "https://www.cisa.gov/cybersecurity-advisories/all.xml";

const OUTPUT_DIR = new URL("../../public/", import.meta.url);
const OUTPUT_FILE = new URL(
  "../../public/research-feed.json",
  import.meta.url
);

function cleanText(text = "") {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extractTag(xml, tag) {
  const match = xml.match(
    new RegExp(
      `<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`,
      "i"
    )
  );

  return cleanText(match?.[1] || "");
}

function extractLink(entry) {
  const hrefMatch = entry.match(
    /<link\b[^>]*href=["']([^"']+)["']/i
  );

  if (hrefMatch) {
    return hrefMatch[1];
  }

  const linkMatch = entry.match(
    /<link\b[^>]*>([\s\S]*?)<\/link>/i
  );

  return cleanText(linkMatch?.[1] || "");
}

async function main() {
  console.log("\nGolden Age Digital Security");
  console.log("CISA Research Collector");
  console.log("-----------------------------");

  const response = await fetch(FEED_URL);

  if (!response.ok) {
    throw new Error(`CISA returned HTTP ${response.status}`);
  }

  const xml = await response.text();

  const entries =
    xml.match(/<(item|entry)\b[\s\S]*?<\/\1>/gi) || [];

  const stories = entries.map((entry, index) => {
    const title = extractTag(entry, "title");

    const date =
      extractTag(entry, "pubDate") ||
      extractTag(entry, "published") ||
      extractTag(entry, "updated") ||
      extractTag(entry, "date");

    return {
      id: `cisa-${index + 1}`,
      title,
      publishedAt: date,
      url: extractLink(entry),
      source: "CISA",
      collectedAt: new Date().toISOString()
    };
  }).filter(story => story.title && story.url);

  await mkdir(OUTPUT_DIR, { recursive: true });

  await writeFile(
    OUTPUT_FILE,
    JSON.stringify(stories, null, 2),
    "utf8"
  );

  console.log(`\nCollected ${stories.length} stories.`);
  console.log("Saved to public/research-feed.json");
  console.log("\nFirst three stories:");

  for (const story of stories.slice(0, 3)) {
    console.log(`\nTITLE: ${story.title}`);
    console.log(`DATE: ${story.publishedAt || "Not provided"}`);
    console.log(`SOURCE: ${story.url}`);
  }

  console.log("\nCollection complete.");
}

main().catch(error => {
  console.error("\nResearch collection failed:", error.message);
  process.exitCode = 1;
});