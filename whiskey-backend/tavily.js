import fs from "node:fs";
import path from "node:path";
import { fetch as undiciFetch } from "undici";

/**
 * Helper to retrieve the Tavily API key from the configuration file.
 * @returns {string|null} - The API key or null if not found.
 */
function getApiKeyFromConfig() {
  const appData = process.env.APPDATA;
  if (!appData) return null;

  const configPath = path.join(appData, 'Whiskey', 'config.json');
  try {
    if (fs.existsSync(configPath)) {
      const configData = fs.readFileSync(configPath, 'utf8');
      const config = JSON.parse(configData);
      return config.tavily_api_key || null;
    }
  } catch (error) {
    // Silently ignore errors during config loading to prevent startup issues
  }
  return null;
}

/**
 * Calls Tavily's official Search API to retrieve web search results.
 * @param {string} query - The search query.
 * @returns {Promise<Array>} - The list of search results.
 * @throws {Error} - If the API key is missing or the API call fails.
 */
export async function searchTavily(query) {
  let apiKey = process.env.TAVILY_API_KEY;

  if (!apiKey) {
    apiKey = getApiKeyFromConfig();
  }

  if (!apiKey) {
    throw new Error("Tavily API key is missing. Please configure it in your Whiskey settings or the configuration file.");
  }

  try {
    const response = await undiciFetch("https://api.tavily.com/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        query,
        search_depth: "basic",
        max_results: 5,
      }),
    });

    if (!response.ok) {
      // Do not log the full error body for security reasons.
      throw new Error(`Tavily API error: ${response.status}`);
    }

    const data = await response.json();
    return data.results || [];
  } catch (error) {
    // Do not log the raw error message if it contains sensitive info.
    console.error("Tavily Search Error occurred.");
    throw error;
  }
}

