import { searchTavily } from "./tavily.js";

async function runTest() {
  try {
    console.log("Testing searchTavily with no keys...");
    await searchTavily("test query");
    console.log("Test passed unexpectedly (key was found).");
  } catch (error) {
    console.log("Caught expected error:", error.message);
    if (error.message.includes("Tavily API key is missing")) {
      console.log("SUCCESS: Correct error message caught.");
    } else {
      console.log("FAILURE: Unexpected error message.");
    process.exit(1);
    }
  }
}

runTest();
