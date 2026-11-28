async function testSearch() {
  try {
    const response = await fetch(
      "https://html.duckduckgo.com/html/?q=cybersecurity+scam"
    );

    console.log("HTTP STATUS:", response.status);

    const html = await response.text();

    const results = [
      ...html.matchAll(
        /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g
      ),
    ];

    console.log("EXTRACTED RESULTS:", results.length);

    results.slice(0, 5).forEach((result, index) => {
      const title = result[2]
        .replace(/<[^>]*>/g, "")
        .replace(/&amp;/g, "&")
        .trim();

      const url = result[1];

      console.log(`\n${index + 1}. ${title}`);
      console.log(url);
    });
  } catch (error) {
    console.error("TEST FAILED:", error.message);
  }
}

testSearch();