async function testArticle() {
  try {
    const searchUrl =
      "https://html.duckduckgo.com/html/?q=cybersecurity+scam";

    console.log("STEP 1: Searching DuckDuckGo...");

    const searchResponse = await fetch(searchUrl);
    const html = await searchResponse.text();

    const match = html.match(
      /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/
    );

    if (!match) {
      console.log("No search result found.");
      return;
    }

    const title = match[2]
      .replace(/<[^>]*>/g, "")
      .replace(/&amp;/g, "&")
      .trim();

    const redirectUrl = match[1].replace(/&amp;/g, "&");

    console.log("\nSEARCH RESULT:", title);
    console.log("STEP 2: Following the result...");

    const articleResponse = await fetch(redirectUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(15000),
    });

    console.log("HTTP STATUS:", articleResponse.status);
    console.log("FINAL URL:", articleResponse.url);
    console.log("CONTENT TYPE:", articleResponse.headers.get("content-type"));

    const articleHtml = await articleResponse.text();

    console.log("PAGE SIZE:", articleHtml.length);
    console.log(
      "HTML RECEIVED:",
      articleHtml.toLowerCase().includes("<html")
    );
  } catch (error) {
    console.error("TEST FAILED:", error.message);
  }
}

testArticle();