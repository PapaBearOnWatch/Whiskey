// Desktop lifecycle, persistence, failure and renderer-isolation tests against a built Whiskey.exe.
// Usage: node tests/desktop-lifecycle.mjs [path\to\Whiskey.exe] [--out results.json]
// Every app run uses a throwaway --user-data-dir; real user data is hashed before and after as proof it is untouched.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const outIndex = args.indexOf("--out");
const outFile = outIndex >= 0 ? args[outIndex + 1] : "";
// The value that follows "--out" is a file name, not the executable. When "--out" is
// absent the index must be -1 so that the first positional argument stays selectable.
const outValueIndex = outIndex >= 0 ? outIndex + 1 : -1;
const exe = resolve(args.find((a, i) => !a.startsWith("--") && i !== outValueIndex) ?? "release/win-unpacked/Whiskey.exe");
const REAL_DATA = join(process.env.APPDATA ?? "", "Whiskey", "research-cache.json");
const SEED = resolve("whiskey-backend/research-cache.seed.json");
const RESEARCH = "http://127.0.0.1:3002";
const GENERATION = "http://127.0.0.1:3001";
const root = mkdtempSync(join(tmpdir(), "whiskey-desktop-test-"));
const results = [];
const live = new Set();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (file) => (existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex") : "missing");
const dataDir = (name) => { const d = join(root, name); mkdirSync(d, { recursive: true }); return d; };

function portInUse(port) {
  return new Promise((resolveCheck) => {
    const socket = connect({ host: "127.0.0.1", port });
    socket.once("connect", () => { socket.destroy(); resolveCheck(true); });
    socket.once("error", () => resolveCheck(false));
  });
}

async function getJson(url, init) {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000), ...init });
  return { status: response.status, body: await response.json().catch(() => null) };
}

async function waitHealthy(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const [a, b] = await Promise.all([getJson(`${RESEARCH}/api/health`), getJson(`${GENERATION}/api/health`)]);
      if (a.status === 200 && b.status === 200) return true;
    } catch { /* not up yet */ }
    await sleep(300);
  }
  return false;
}

function start(userData, extra = []) {
  const child = spawn(exe, [`--user-data-dir=${userData}`, ...extra], { stdio: "ignore", windowsHide: false });
  child.exited = false;
  child.once("exit", () => { child.exited = true; });
  live.add(child);
  return child;
}

function windowTitle(pid) {
  try {
    return execFileSync("powershell", ["-NoProfile", "-Command", `(Get-Process -Id ${pid} -ErrorAction SilentlyContinue).MainWindowTitle`], { encoding: "utf8" }).trim();
  } catch { return ""; }
}

// Polls window titles until the process exits or the time runs out.
function observeWindows(pid, seconds) {
  const script = `$seen=@{}; $end=(Get-Date).AddSeconds(${seconds}); $gone=$false
while((Get-Date) -lt $end){ Get-Process Whiskey -ErrorAction SilentlyContinue | Where-Object MainWindowTitle | ForEach-Object { $seen[$_.MainWindowTitle]=1 }; if(-not (Get-Process -Id ${pid} -ErrorAction SilentlyContinue)){ $gone=$true; break }; Start-Sleep -Milliseconds 150 }
@{titles=@($seen.Keys); exited=$gone} | ConvertTo-Json -Compress`;
  return JSON.parse(execFileSync("powershell", ["-NoProfile", "-Command", script], { encoding: "utf8" }).trim());
}

async function closeGracefully(child, timeoutMs = 20000) {
  if (child.exited) return true;
  try { execFileSync("taskkill", ["/PID", String(child.pid)], { stdio: "ignore" }); } catch { /* window may already be closing */ }
  const deadline = Date.now() + timeoutMs;
  while (!child.exited && Date.now() < deadline) await sleep(250);
  if (!child.exited) { forceKill(child); return false; }
  live.delete(child);
  return true;
}

function forceKill(child) {
  try { execFileSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" }); } catch { /* already gone */ }
  live.delete(child);
}

async function portsFreeWithin(ms = 8000) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (!(await portInUse(3001)) && !(await portInUse(3002))) return true;
    await sleep(250);
  }
  return false;
}

async function test(id, name, expected, run) {
  let actual;
  let pass = false;
  try {
    const outcome = await run();
    pass = outcome.pass;
    actual = outcome.actual;
  } catch (error) {
    actual = `Test threw: ${error instanceof Error ? error.message : String(error)}`;
  }
  for (const child of [...live]) forceKill(child);
  await portsFreeWithin(10000);
  results.push({ id, name, expected, actual, result: pass ? "PASS" : "FAIL" });
  console.log(`${pass ? "PASS" : "FAIL"}  ${id} ${name}\n      expected: ${expected}\n      actual:   ${actual}`);
}

async function cdp(port) {
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page" && t.url.startsWith("whiskey://")); } catch { /* retry */ }
    if (!page) await sleep(500);
  }
  if (!page) throw new Error("Renderer page was not found over the debugging port.");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let n = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); };
  const evaluate = (expression) => new Promise((resolveEval) => {
    const id = ++n;
    waiting.set(id, (d) => resolveEval(d.result?.result?.value ?? d.result?.exceptionDetails?.text));
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
  });
  return { evaluate, close: () => ws.close() };
}

// ---------------------------------------------------------------------------
if (!existsSync(exe)) { console.error(`Executable not found: ${exe}`); process.exit(2); }
if ((await portInUse(3001)) || (await portInUse(3002))) {
  console.error("Ports 3001/3002 are in use. Close Whiskey and any dev servers first.");
  process.exit(2);
}

const realBefore = sha(REAL_DATA);
const seedBefore = sha(SEED);
console.log(`Testing ${exe}\nScratch folder ${root}\n`);

await test("D1", "Cold start with empty user data", "Both services report healthy; window titled 'Whiskey'; research cache seeded byte-for-byte from the bundled seed", async () => {
  const dir = dataDir("d1");
  const t0 = Date.now();
  const app = start(dir);
  const healthy = await waitHealthy();
  const seconds = ((Date.now() - t0) / 1000).toFixed(1);
  await sleep(1500);
  const title = windowTitle(app.pid);
  const seeded = sha(join(dir, "research-cache.json"));
  const sources = healthy ? (await getJson(`${RESEARCH}/api/sources`)).status : 0;
  return {
    pass: healthy && /^Whiskey/.test(title) && seeded === seedBefore && sources === 200,
    actual: `healthy=${healthy} in ${seconds}s; title="${title}"; seeded cache matches seed=${seeded === seedBefore}; /api/sources=${sources}`,
  };
});

await test("D2", "Normal close shuts everything down", "Process exits on window close and ports 3001/3002 are released", async () => {
  const app = start(dataDir("d2"));
  if (!(await waitHealthy())) return { pass: false, actual: "Services did not start." };
  await sleep(1500);
  const exitedCleanly = await closeGracefully(app);
  const freed = await portsFreeWithin();
  return { pass: exitedCleanly && freed, actual: `exitedCleanly=${exitedCleanly}; portsFreed=${freed}` };
});

await test("D3", "Saved draft persists across restart", "A draft saved through the API is still present, unchanged, after quitting and relaunching", async () => {
  const dir = dataDir("d3");
  const marker = `Persistence marker ${Date.now()}`;
  let app = start(dir);
  if (!(await waitHealthy())) return { pass: false, actual: "First launch did not start." };
  const { body } = await getJson(`${RESEARCH}/api/research-cache`);
  const target = body.stories.find((s) => !s.articleDraft);
  const put = await getJson(`${RESEARCH}/api/research-draft`, {
    method: "PUT",
    headers: { "Content-Type": "application/json", Origin: "whiskey://app" },
    body: JSON.stringify({ url: target.canonicalUrl || target.url, articleDraft: marker, articleDraftTitle: "Test title", draftStatus: "Pending human review", draftNotes: "test", confirmOverwrite: false }),
  });
  await closeGracefully(app);
  await portsFreeWithin();
  app = start(dir);
  if (!(await waitHealthy())) return { pass: false, actual: "Second launch did not start." };
  const after = (await getJson(`${RESEARCH}/api/research-cache`)).body.stories.find((s) => s.url === target.url);
  return {
    pass: put.status === 200 && after?.articleDraft === marker && after.draftStatus === "Pending human review",
    actual: `save status=${put.status}; draft after restart ${after?.articleDraft === marker ? "matches" : "differs/missing"}; status="${after?.draftStatus}"`,
  };
});

await test("D4", "Existing user data is never overwritten by the seed", "A pre-existing cache is byte-identical after launch and still served", async () => {
  const dir = dataDir("d4");
  const custom = JSON.stringify([{ id: "keep-1", title: "Existing record", url: "https://www.cisa.gov/example-existing", source: "CISA", publishedAt: "2026-01-01T00:00:00Z" }]);
  writeFileSync(join(dir, "research-cache.json"), custom);
  const before = sha(join(dir, "research-cache.json"));
  const app = start(dir);
  const healthy = await waitHealthy();
  const served = healthy ? (await getJson(`${RESEARCH}/api/research-cache`)).body.stories.length : -1;
  await closeGracefully(app);
  const after = sha(join(dir, "research-cache.json"));
  return { pass: healthy && before === after && served === 1, actual: `healthy=${healthy}; file unchanged=${before === after}; records served=${served} (expected 1, not the seed's)` };
});

await test("D5", "Corrupt user data is preserved, not replaced", "An error dialog is shown, no working Whiskey window ever opens, and the corrupt file is byte-identical afterwards", async () => {
  const dir = dataDir("d5");
  writeFileSync(join(dir, "research-cache.json"), "{ not valid json");
  const before = sha(join(dir, "research-cache.json"));
  const app = start(dir);
  const seen = observeWindows(app.pid, 15);
  forceKill(app);
  const after = sha(join(dir, "research-cache.json"));
  return {
    pass: seen.titles.includes("Error") && !seen.titles.some((t) => /^Whiskey/.test(t)) && before === after,
    actual: `window titles seen=${JSON.stringify(seen.titles)}; exited=${seen.exited}; file unchanged=${before === after}`,
  };
});

await test("D6", "Port 3002 already in use", "An error dialog is shown, no working Whiskey window opens, and the other program keeps the port", async () => {
  const dummy = createHttpServer((_q, s) => s.end("not-whiskey"));
  await new Promise((r) => dummy.listen(3002, "127.0.0.1", r));
  try {
    const app = start(dataDir("d6"));
    const seen = observeWindows(app.pid, 15);
    const body = await (await fetch(`${RESEARCH}/api/health`)).text();
    forceKill(app);
    return {
      pass: seen.titles.includes("Error") && !seen.titles.some((t) => /^Whiskey/.test(t)) && body === "not-whiskey",
      actual: `window titles seen=${JSON.stringify(seen.titles)}; exited=${seen.exited}; port 3002 still the other program=${body === "not-whiskey"}`,
    };
  } finally {
    await new Promise((r) => dummy.close(r));
  }
});

await test("D7", "Second launch is refused (single instance)", "Second process exits quickly; the first keeps running and healthy", async () => {
  const dir = dataDir("d7");
  const first = start(dir);
  if (!(await waitHealthy())) return { pass: false, actual: "First instance did not start." };
  const second = start(dir);
  const deadline = Date.now() + 10000;
  while (!second.exited && Date.now() < deadline) await sleep(250);
  const stillHealthy = (await getJson(`${RESEARCH}/api/health`)).status === 200;
  return { pass: second.exited && !first.exited && stillHealthy, actual: `second exited=${second.exited}; first running=${!first.exited}; still healthy=${stillHealthy}` };
});

await test("D8", "Renderer isolation and navigation limits", "No Node access; only getStatus bridged; strict CSP served and enforced against inline scripts; outside navigation and popups blocked", async () => {
  const app = start(dataDir("d8"), ["--remote-debugging-port=9333"]);
  if (!(await waitHealthy())) return { pass: false, actual: "App did not start." };
  const page = await cdp(9333);
  await sleep(1500);
  try {
    const facts = JSON.parse(await page.evaluate(`(async () => JSON.stringify({
      origin: location.origin,
      require: typeof require,
      process: typeof process,
      bridge: Object.keys(window.whiskeyDesktop || {}),
      frozen: Object.isFrozen(window.whiskeyDesktop || {}),
      csp: await fetch(location.href).then((r) => r.headers.get("content-security-policy") || ""),
      inlineScriptRan: (() => { const s = document.createElement("script"); s.textContent = "window.__inlineRan = true"; document.head.appendChild(s); return window.__inlineRan === true; })(),
      popup: window.open("http://example.com") === null
    }))()`));
    await page.evaluate(`location.href = "http://example.com/"`);
    await sleep(1500);
    const originAfter = await page.evaluate("location.origin");
    const pass = facts.origin === "whiskey://app" && facts.require === "undefined" && facts.process === "undefined" &&
      JSON.stringify(facts.bridge) === '["getStatus"]' && facts.frozen && /script-src 'self'/.test(facts.csp) && !/unsafe-eval|script-src[^;]*unsafe-inline/.test(facts.csp) &&
      !facts.inlineScriptRan && facts.popup && originAfter === "whiskey://app";
    return { pass, actual: `${JSON.stringify(facts)}; origin after outside navigation attempt=${originAfter}` };
  } finally {
    page.close();
  }
});

await test("D9", "Unapproved web origin cannot use the backend", "Requests from an unlisted origin do not receive CORS permission", async () => {
  const app = start(dataDir("d9"));
  if (!(await waitHealthy())) return { pass: false, actual: "App did not start." };
  const evil = await fetch(`${RESEARCH}/api/research-cache`, { headers: { Origin: "https://evil.example" } });
  const good = await fetch(`${RESEARCH}/api/research-cache`, { headers: { Origin: "whiskey://app" } });
  const evilAllow = evil.headers.get("access-control-allow-origin");
  const goodAllow = good.headers.get("access-control-allow-origin");
  return { pass: evilAllow !== "https://evil.example" && evilAllow !== "*" && goodAllow === "whiskey://app", actual: `evil origin allow header="${evilAllow}"; app origin allow header="${goodAllow}"` };
});

await test("D10", "Status bridge works in the packaged app", "getStatus() resolves from the app window with services ready and a version equal to package.json", async () => {
  const expectedVersion = JSON.parse(readFileSync("package.json", "utf8")).version;
  const app = start(dataDir("d10"), ["--remote-debugging-port=9334"]);
  if (!(await waitHealthy())) return { pass: false, actual: "App did not start." };
  const page = await cdp(9334);
  await sleep(1500);
  try {
    const raw = await page.evaluate(`window.whiskeyDesktop.getStatus().then((s) => JSON.stringify(s), (e) => "REJECTED: " + e.message)`);
    if (typeof raw !== "string" || raw.startsWith("REJECTED")) return { pass: false, actual: String(raw) };
    const status = JSON.parse(raw);
    return {
      pass: status.appVersion === expectedVersion && status.research === "ready" && status.generation === "ready",
      actual: `appVersion=${status.appVersion} (package.json ${expectedVersion}); research=${status.research}; generation=${status.generation}; ollama=${status.ollama}`,
    };
  } finally {
    page.close();
  }
});

rmSync(root, { recursive: true, force: true });
const realAfter = sha(REAL_DATA);
const seedAfter = sha(SEED);
const untouched = realBefore === realAfter && seedBefore === seedAfter;
console.log(`\nReal user data unchanged: ${realBefore === realAfter}; project seed unchanged: ${seedBefore === seedAfter}`);

const failed = results.filter((r) => r.result === "FAIL").length;
console.log(`\nPassed ${results.length - failed} of ${results.length}.`);
if (outFile) writeFileSync(outFile, JSON.stringify({ executable: exe, ranAt: new Date().toISOString(), realDataUntouched: untouched, results }, null, 2));
process.exit(failed || !untouched ? 1 : 0);
