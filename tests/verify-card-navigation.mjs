// Interactive verification of dashboard card navigation + filters + Article Drafts auto-selection
// against a BUILT Whiskey.exe. Uses a throwaway --user-data-dir seeded with fixture data.
// Usage: node tests/verify-card-navigation.mjs <path\to\Whiskey.exe>
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const exe = resolve(process.argv[2] ?? "release/win-unpacked/Whiskey.exe");
const REAL_DATA = join(process.env.APPDATA ?? "", "Whiskey", "research-cache.json");
const RESEARCH = "http://127.0.0.1:3002";
const GENERATION = "http://127.0.0.1:3001";
const root = mkdtempSync(join(tmpdir(), "whiskey-nav-test-"));
const results = [];
const LOG = join(root, "nav-results.json");
const TRACE = process.env.NAV_TRACE_FILE || "";
const step = (m) => {
  const line = `[step ${new Date().toISOString()}] ${m}`;
  console.log(line);
  if (TRACE) { try { appendFileSync(TRACE, line + "\n"); } catch {} }
};
step("script start");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (f) => (existsSync(f) ? createHash("sha256").update(readFileSync(f)).digest("hex") : "missing");

function portInUse(port) {
  return new Promise((res) => {
    const s = connect({ host: "127.0.0.1", port });
    s.once("connect", () => { s.destroy(); res(true); });
    s.once("error", () => res(false));
  });
}
async function getJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(4000) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function waitHealthy(timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const [a, b] = await Promise.all([getJson(`${RESEARCH}/api/health`), getJson(`${GENERATION}/api/health`)]);
      if (a.status === 200 && b.status === 200) return true;
    } catch { /* not up */ }
    await sleep(300);
  }
  return false;
}
async function cdp(port) {
  step(`cdp: fetching target list from :${port}`);
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page" && t.url.startsWith("whiskey://")); } catch { /* retry */ }
    if (!page) await sleep(500);
  }
  if (!page) throw new Error("Renderer page not found.");
  step(`cdp: target found, opening websocket ${page.webSocketDebuggerUrl}`);
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = (e) => j(new Error("ws error")); });
  step("cdp: websocket open");
  let n = 0;
  const waiting = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); };
  const evaluate = (expression) => new Promise((resolveEval) => {
    const id = ++n;
    const timer = setTimeout(() => { waiting.delete(id); resolveEval("__TIMEOUT__"); }, 15000);
    waiting.set(id, (d) => { clearTimeout(timer); resolveEval(d.result?.result?.value ?? d.result?.exceptionDetails?.text ?? null); });
    ws.send(JSON.stringify({ id, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } }));
  });
  return { evaluate, close: () => ws.close() };
}


const mk = (id, title, extra = {}) => ({
  id, title, url: `https://consumer.ftc.gov/zzfixture/${id}`, source: "FTC", publishedAt: "2026-05-01",
  summary: "summary", collectedAt: "2026-05-01T00:00:00Z", sourceClassification: "APPROVED_SOURCE",
  retrievalStatus: "succeeded", extractionStatus: "succeeded", researchQueueStatus: "queued",
  sourceText: "x".repeat(300), ...extra,
});

// The backend re-derives sourceClassification from the URL hostname, so the
// "needs review" fixture must use a host outside the approved list.
const mkOutside = (id, title, extra = {}) =>
  mk(id, title, { url: `https://news.example.org/${id}`, source: "Example Blog", sourceClassification: "MANUAL_SOURCE_REVIEW_REQUIRED", ...extra });

const fixture = [
  mk("a1", "ZZFIXTURE Approved one", { articleDraft: "# ZZFIXTURE Approved one\n\nBody text here.", articleDraftTitle: "ZZFIXTURE Approved one", draftStatus: "Pending human review", draftNotes: "note" }),
  mkOutside("a2", "ZZFIXTURE Outside list", {}),
  mk("a3", "ZZFIXTURE Fetch failed", { retrievalStatus: "failed", extractionStatus: "failed", errorMessage: "HTTP 403" }),
  mk("a4", "ZZFIXTURE Approved draft two", { articleDraft: "# ZZFIXTURE Approved draft two\n\nMore body.", articleDraftTitle: "ZZFIXTURE Approved draft two", draftStatus: "Pending human review" }),
  mk("a5", "ZZFIXTURE Done article", { articleDraft: "# ZZFIXTURE Done article\n\nFinal.", articleDraftTitle: "ZZFIXTURE Done article", draftStatus: "Approved by human editor" }),
];

const userData = join(root, "ud");
step("creating fixture user-data-dir");
mkdirSync(userData, { recursive: true });
writeFileSync(join(userData, "research-cache.json"), JSON.stringify(fixture, null, 2));

step("hashing real user data");
const realBefore = sha(REAL_DATA);
step("checking exe exists");
if (!existsSync(exe)) { console.error(`Executable not found: ${exe}`); process.exit(2); }
step("checking ports");
if ((await portInUse(3001)) || (await portInUse(3002))) { console.error("Ports 3001/3002 in use."); process.exit(2); }
step("ports free, spawning app");

const child = spawn(exe, [`--user-data-dir=${userData}`, "--remote-debugging-port=9445"], { stdio: "ignore", windowsHide: false });
let exited = false;
child.once("exit", () => { exited = true; });
step("app spawned");

// Watchdog: never hang the suite.
const watchdog = setTimeout(() => {
  console.log("FAIL  WATCHDOG  Test suite exceeded 240s and was aborted.");
  try { child.kill(); } catch {}
  process.exit(1);
}, 240000);

// (LOG is declared near the top of the file)


async function test(id, name, fn) {
  try {
    const r = await fn();
    results.push({ id, name, result: r?.pass ? "PASS" : "FAIL", actual: r?.actual });
    console.log(`${r?.pass ? "PASS" : "FAIL"}  ${id} ${name}\n      actual: ${r?.actual}`);
  } catch (e) {
    results.push({ id, name, result: "FAIL", actual: e.message });
    console.log(`FAIL  ${id} ${name}\n      actual: ${e.message}`);
  }
  writeFileSync(LOG, JSON.stringify({ results }, null, 2));
}

try {
  step("waiting for app healthy");
  const healthy = await waitHealthy();
  step(`healthy=${healthy}`);
  clearTimeout(watchdog);

  if (!healthy) { console.error("App did not become healthy."); process.exit(2); }
  step("connecting to CDP");
  const page = await cdp(9445);
  step("CDP connected");
  await sleep(2500);
  step("evaluating card list");

  const cards = await page.evaluate(`JSON.stringify(Array.from(document.querySelectorAll('button[aria-label]')).filter(b=>/^Go to /.test(b.getAttribute('aria-label'))).map(b=>({aria:b.getAttribute('aria-label'),tag:b.tagName,text:(b.innerText||'').split('\\n')[0]})))`);
  const cardList = JSON.parse(cards || "[]");

  await test("N1", "All five dashboard cards render as clickable buttons", async () => {
    const pass = cardList.length === 5 && cardList.every((c) => c.tag === "BUTTON");
    return { pass, actual: `${cardList.length} cards: ${cardList.map((c) => `${c.tag}:${c.text}`).join(" | ")}` };
  });

  // The dashboard cards only exist while the Dashboard page is mounted, so return to it
  // before clicking a card.
  const goDashboard = async () => {
    await page.evaluate(`(()=>{const b=Array.from(document.querySelectorAll('aside nav button')).find(x=>/^Dashboard$/i.test((x.innerText||'').trim())); if(b) b.click(); return !!b;})()`);
    await sleep(700);
  };

  const clickCard = async (ariaPrefix) => {
    await goDashboard();
    await page.evaluate(`(()=>{const b=Array.from(document.querySelectorAll('button[aria-label]')).find(x=>x.getAttribute('aria-label').startsWith(${JSON.stringify(ariaPrefix)})); if(b) b.click(); return !!b;})()`);
    await sleep(1000);
    const state = await page.evaluate(`JSON.stringify((()=>{
      const main = document.querySelector('main') || document.body;
      const crumb = (main.querySelector('header p')||{}).innerText || '';
      const h2 = (main.querySelector('header h2')||{}).innerText || '';
      const banners = Array.from(main.querySelectorAll('[role="status"]')).map(e=>e.innerText.trim());
      const selects = Array.from(main.querySelectorAll('section select')).map(s=>Array.from(s.options).map(o=>o.text.trim()));
      const textareas = Array.from(main.querySelectorAll('textarea')).map(t=>(t.value||'').slice(0,120));
      const selectedOption = (()=>{const s=main.querySelector('select'); return s && s.selectedIndex>=0 ? s.options[s.selectedIndex].text.trim() : '';})();
      const visibleTitles = Array.from(main.querySelectorAll('article h4')).map(h=>h.innerText.trim());
      return { crumb, h2, banners, selects, textareas, selectedOption, visibleTitles,
               bodyText: main.innerText.slice(0,4000) };
    })())`);
    return JSON.parse(state);
  };

  await test("N2", "Card 1 'Stories in queue' navigates to Research Queue with all stories", async () => {
    const s = await clickCard("Go to Research Queue showing all stories in queue");
    const onQueue = /Research Queue/.test(s.crumb) && s.h2.trim() === "Research Queue";
    const noFilter = !s.banners.some((t) => /sources need manual review|retrieval or extraction failures/.test(t));
    const showsBoth = s.visibleTitles.includes("ZZFIXTURE Approved one") && s.visibleTitles.includes("ZZFIXTURE Outside list");
    const pass = onQueue && noFilter && showsBoth;
    return { pass, actual: `crumb="${s.crumb.trim()}" h2="${s.h2.trim()}" noActiveFilter=${noFilter} showsApprovedOne=${s.visibleTitles.includes("ZZFIXTURE Approved one")} showsOutsideList=${s.visibleTitles.includes("ZZFIXTURE Outside list")} visible=${s.visibleTitles.length}` };
  });

  await test("N3", "Card 2 'Source review required' filters to unapproved sources only", async () => {
    const s = await clickCard("Go to Research Queue filtered to source review required");
    const banner = s.banners.find((t) => /sources need manual review/.test(t)) || "";
    const showsOutside = s.visibleTitles.includes("ZZFIXTURE Outside list");
    const hidesApproved = !s.visibleTitles.includes("ZZFIXTURE Approved one");
    const pass = /Research Queue/.test(s.h2) && !!banner && showsOutside && hidesApproved;
    return { pass, actual: `h2="${s.h2.trim()}" banner="${banner.trim()}" showsOutsideList=${showsOutside} hidesApprovedOne=${hidesApproved} visible=${s.visibleTitles.length}` };
  });

  await test("N4", "Card 3 'Retrieval problems' filters to retrieval/extraction failures only", async () => {
    const s = await clickCard("Go to Research Queue filtered to retrieval/extraction failures");
    const banner = s.banners.find((t) => /retrieval or extraction failures/.test(t)) || "";
    const showsFailed = s.visibleTitles.includes("ZZFIXTURE Fetch failed");
    const hidesApproved = !s.visibleTitles.includes("ZZFIXTURE Approved one");
    const pass = /Research Queue/.test(s.h2) && !!banner && showsFailed && hidesApproved;
    return { pass, actual: `h2="${s.h2.trim()}" banner="${banner.trim()}" showsFetchFailed=${showsFailed} hidesApprovedOne=${hidesApproved} visible=${s.visibleTitles.length}` };
  });

  await test("N5", "Card 4 'Drafts awaiting review' opens Article Drafts filtered to awaiting-review", async () => {
    const s = await clickCard("Go to Article Drafts filtered to drafts awaiting review");
    const onDrafts = s.h2.trim() === "Article Drafts";
    const options = (s.selects[0] || []);
    const hasAwaiting = options.includes("ZZFIXTURE Approved one") || options.includes("ZZFIXTURE Approved draft two");
    const hasCompleted = options.includes("ZZFIXTURE Done article");
    const filterNotice = /Showing drafts awaiting human review/.test(s.bodyText);
    const pass = onDrafts && filterNotice && hasAwaiting && !hasCompleted;
    return { pass, actual: `h2="${s.h2.trim()}" filterNotice=${filterNotice} options=${JSON.stringify(options)}` };
  });

  await test("N6", "Article Drafts auto-selects a draft in the awaiting-review filter", async () => {
    const s = JSON.parse(await page.evaluate(`JSON.stringify((()=>{
      const main = document.querySelector('main') || document.body;
      const sel = main.querySelector('select');
      const ta = main.querySelector('textarea');
      return { selected: (sel && sel.selectedIndex>=0) ? sel.options[sel.selectedIndex].text.trim() : '',
               textarea: ta ? (ta.value||'') : '' };
    })())`));
    const prefilled = s.textarea.trim().length > 0;
    const pass = prefilled && /Approved/.test(s.selected);
    return { pass, actual: `selectedOption="${s.selected}" textareaPrefilled=${prefilled} textareaHead="${s.textarea.slice(0,60)}"` };
  });

  await test("N7", "Card 5 'Completed articles' navigates to Completed Articles", async () => {
    const s = await clickCard("Go to Completed Articles");
    const onCompleted = s.h2.trim() === "Completed Articles";
    const showsDone = s.visibleTitles.includes("ZZFIXTURE Done article") || (s.selects[0] || []).includes("ZZFIXTURE Done article");
    const pass = onCompleted && showsDone;
    return { pass, actual: `h2="${s.h2.trim()}" showsDoneArticle=${showsDone} options=${JSON.stringify(s.selects[0]||[])}` };
  });

  await test("N8", "Reset control restores the unfiltered Article Drafts list", async () => {
    // Go back to the awaiting-review filter, then use the in-app "Show all stories" reset.
    await clickCard("Go to Article Drafts filtered to drafts awaiting review");
    const draftOpts = `Array.from((document.querySelector('main section select')||{options:[]}).options).map(o=>o.text.trim())`;
    const before = JSON.parse(await page.evaluate(`JSON.stringify({opts: ${draftOpts}})`));
    const clicked = await page.evaluate(`(()=>{const b=Array.from(document.querySelectorAll('main button')).find(x=>/^Show all stories$/i.test((x.innerText||'').trim())); if(b) b.click(); return !!b;})()`);
    await sleep(900);
    const after = JSON.parse(await page.evaluate(`JSON.stringify({opts: ${draftOpts}})`));
    const pass = clicked && after.opts.includes("ZZFIXTURE Done article") && after.opts.includes("ZZFIXTURE Approved draft two") && !before.opts.includes("ZZFIXTURE Done article");
    return { pass, actual: `resetClicked=${clicked} beforeOptions=${JSON.stringify(before.opts)} afterOptions=${JSON.stringify(after.opts)}` };
  });

  page.close();
} finally {
  if (!exited) { try { child.kill(); } catch {} }
  await sleep(1500);
  rmSync(root, { recursive: true, force: true });
}

const realAfter = sha(REAL_DATA);
const failed = results.filter((r) => r.result === "FAIL").length;
console.log(`\nReal user data unchanged: ${realBefore === realAfter}`);
console.log(`Passed ${results.length - failed} of ${results.length}.`);
process.exit(failed || realBefore !== realAfter ? 1 : 0);
