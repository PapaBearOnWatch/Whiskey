import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, shell } from "electron";
import { spawn } from "node:child_process";
import { constants as fsConstants } from "node:fs";
import { access, copyFile, mkdir, readFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { startResearchServer, stopResearchServer } from "../whiskey-backend/index.js";
import { startGenerationServer, stopGenerationServer } from "../server.mjs";

const APP_SCHEME = "whiskey";
const APP_ORIGIN = "whiskey://app";
const RESEARCH_HEALTH_URL = "http://127.0.0.1:3002/api/health";
const GENERATION_HEALTH_URL = "http://127.0.0.1:3001/api/health";
const OLLAMA_TAGS_URL = "http://127.0.0.1:11434/api/tags";
const REQUIRED_MODEL = "gemma4:e2b";
const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT_TYPES = new Map([
  [".html", "text/html; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".css", "text/css; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".png", "image/png"],
  [".ico", "image/x-icon"],
  [".woff", "font/woff"],
  [".woff2", "font/woff2"]
]);

protocol.registerSchemesAsPrivileged([{
  scheme: APP_SCHEME,
  privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
}]);

// Use one data folder (%APPDATA%\Whiskey) for development and packaged builds.
app.setName("Whiskey");

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) app.quit();

let mainWindow;
let viteProcess;
let ownsResearchServer = false;
let ownsGenerationServer = false;
let shutdownStarted = false;
let shutdownComplete = false;
let shutdownPromise;
let status = {
  research: "starting",
  generation: "starting",
  ollama: "checking",
  model: REQUIRED_MODEL,
  dataDirectory: "",
  mascotAvailable: false
};

function delay(milliseconds) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, milliseconds));
}

async function fetchJson(url, timeoutMilliseconds = 2500) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMilliseconds) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function waitForHealth(url, serviceName, timeoutMilliseconds = 10000) {
  const deadline = Date.now() + timeoutMilliseconds;
  let lastError = "No response";
  while (Date.now() < deadline) {
    try {
      const result = await fetchJson(url);
      if (result.status === "ok") return result;
      lastError = `${serviceName} returned an unexpected health response.`;
    } catch (error) {
      lastError = error instanceof Error ? error.message : "No response";
    }
    await delay(250);
  }
  throw new Error(`${serviceName} did not become ready: ${lastError}`);
}

async function initializeUserData() {
  const dataDirectory = app.getPath("userData");
  const cachePath = join(dataDirectory, "research-cache.json");
  status.dataDirectory = dataDirectory;
  await mkdir(dataDirectory, { recursive: true });

  try {
    await access(cachePath);
    return cachePath;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  // Both dev and packaged builds bootstrap from the tracked, draft-free seed so
  // a fresh clone behaves identically. The working cache (which holds local
  // draft state) is gitignored and is only used by the standalone backend.
  const bootstrapCachePath = app.isPackaged
    ? join(process.resourcesPath, "bootstrap", "research-cache.json")
    : join(PROJECT_ROOT, "whiskey-backend", "research-cache.seed.json");
  try {
    const contents = await readFile(bootstrapCachePath);
    const parsed = JSON.parse(contents.toString("utf8"));
    if (!Array.isArray(parsed)) throw new Error("The existing research cache is not a JSON article array.");
    await copyFile(bootstrapCachePath, cachePath, fsConstants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code === "EEXIST") return cachePath;
    throw new Error(`Existing research data could not be migrated safely: ${error.message}`);
  }
  return cachePath;
}

async function startServices() {
  const researchCachePath = await initializeUserData();

  await startResearchServer({
    cachePath: researchCachePath,
    allowedOrigins: [APP_ORIGIN],
    enableAutomaticCollection: true
  });
  ownsResearchServer = true;
  await waitForHealth(RESEARCH_HEALTH_URL, "Whiskey research service");
  const savedCache = await fetchJson("http://127.0.0.1:3002/api/research-cache");
  if (!Array.isArray(savedCache.stories)) throw new Error("Whiskey research cache did not return an article array.");
  status.research = "ready";

  try {
    await startGenerationServer({ allowedOrigins: [APP_ORIGIN] });
    ownsGenerationServer = true;
  } catch (error) {
    if (error.code !== "EADDRINUSE") throw error;
  }
  await waitForHealth(GENERATION_HEALTH_URL, "Whiskey generation adapter");
  status.generation = "ready";

  try {
    const tags = await fetchJson(OLLAMA_TAGS_URL, 3500);
    status.ollama = tags.models?.some((model) => model.name === REQUIRED_MODEL) ? "ready" : "model-missing";
  } catch {
    status.ollama = "offline";
  }

  status.mascotAvailable = await canRead(join(PROJECT_ROOT, "assets", "whiskey", "whiskey-256.png"));
}

async function canRead(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function mimeType(filePath) {
  return CONTENT_TYPES.get(extname(filePath).toLowerCase()) || "application/octet-stream";
}

async function registerPackagedProtocol() {
  const distRoot = resolve(app.getAppPath(), "dist");
  await protocol.handle(APP_SCHEME, async (request) => {
    try {
      const requestUrl = new URL(request.url);
      if (requestUrl.hostname !== "app") return new Response("Not found", { status: 404 });
      const decodedPath = decodeURIComponent(requestUrl.pathname).replace(/^[/\\]+/, "");
      const relativePath = decodedPath || "index.html";
      const targetPath = resolve(distRoot, relativePath);
      const relativePathCheck = relative(distRoot, targetPath);
      if (relativePathCheck.startsWith(`..${sep}`) || relativePathCheck === ".." || isAbsolute(relativePathCheck)) {
        return new Response("Forbidden", { status: 403 });
      }

      let content;
      try {
        content = await readFile(targetPath);
      } catch (error) {
        if (error.code !== "ENOENT" || extname(relativePath)) throw error;
        content = await readFile(join(distRoot, "index.html"));
      }

      const headers = {
        "Content-Type": mimeType(targetPath),
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' http://127.0.0.1:3001 http://127.0.0.1:3002; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
      };
      if (relativePath === "index.html") headers["Cache-Control"] = "no-cache";
      return new Response(content, { headers });
    } catch {
      return new Response("Not found", { status: 404 });
    }
  });
}

async function startViteForDevelopment() {
  const url = process.env.WHISKEY_VITE_DEV_SERVER || "http://127.0.0.1:8080";
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
    const html = await response.text();
    if (response.ok && html.includes("id=\"root\"")) return url;
    throw new Error("Port 8080 is serving a different application.");
  } catch (error) {
    if (error.message === "Port 8080 is serving a different application.") throw error;
  }

  const viteEntry = join(PROJECT_ROOT, "node_modules", "vite", "bin", "vite.js");
  viteProcess = spawn(process.execPath, [viteEntry, "--host", "127.0.0.1", "--port", "8080", "--strictPort"], {
    cwd: PROJECT_ROOT,
    windowsHide: true,
    stdio: "inherit"
  });
  viteProcess.once("error", (error) => console.error("Vite failed to start:", error.message));
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (response.ok && (await response.text()).includes("id=\"root\"")) return url;
    } catch {}
    await delay(250);
  }
  throw new Error("The Vite desktop frontend did not become ready on 127.0.0.1:8080.");
}

function createMainWindow() {
  const iconPath = join(PROJECT_ROOT, "assets", "whiskey", "whiskey-256.png");
  const windowOptions = {
    width: 1440,
    height: 960,
    minWidth: 980,
    minHeight: 700,
    title: "Whiskey — Golden Age Digital Security",
    autoHideMenuBar: true,
    backgroundColor: "#f7f7f3",
    webPreferences: {
      preload: join(PROJECT_ROOT, "desktop", "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  };
  if (status.mascotAvailable) windowOptions.icon = iconPath;
  mainWindow = new BrowserWindow(windowOptions);
  mainWindow.webContents.on("context-menu", (_event, params) => {
  const menuItems = [];

  if (params.selectionText.trim()) {
    menuItems.push({
      label: "Copy",
      role: "copy"
    });
  }

  if (params.isEditable) {
    menuItems.push(
      { label: "Cut", role: "cut" },
      { label: "Paste", role: "paste" }
    );
  }

  menuItems.push({ type: "separator" });
  menuItems.push({ label: "Select All", role: "selectAll" });

  Menu.buildFromTemplate(menuItems).popup({ window: mainWindow });
});

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) void shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    const allowed = app.isPackaged ? url.startsWith(`${APP_ORIGIN}/`) : url.startsWith("http://127.0.0.1:8080/");
    if (!allowed) event.preventDefault();
  });

  if (app.isPackaged) {
    void mainWindow.loadURL(`${APP_ORIGIN}/`);
  } else {
    void startViteForDevelopment().then((url) => mainWindow?.loadURL(url)).catch((error) => {
      dialog.showErrorBox("Whiskey frontend failed to start", error.message);
      app.quit();
    });
  }
  mainWindow.on("closed", () => { mainWindow = undefined; });
}

async function shutdownServices() {
  const stops = [];
  if (ownsResearchServer) stops.push(stopResearchServer());
  if (ownsGenerationServer) stops.push(stopGenerationServer());
  if (viteProcess && !viteProcess.killed) viteProcess.kill();
  await Promise.allSettled(stops);
}

ipcMain.handle("whiskey:get-status", (event) => {
  // URL.origin is "null" for custom schemes, so compare protocol and host instead.
  const sender = new URL(event.senderFrame.url);
  const fromApp = sender.protocol === `${APP_SCHEME}:` && sender.host === "app";
  const fromDevServer = sender.protocol === "http:" && ["127.0.0.1:8080", "localhost:8080"].includes(sender.host);
  if (!fromApp && !(fromDevServer && !app.isPackaged)) {
    throw new Error("Status access is only available to the Whiskey app window.");
  }
  return { ...status, appVersion: app.getVersion() };
});

if (hasSingleInstanceLock) {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    try {
      await startServices();
      if (app.isPackaged) await registerPackagedProtocol();
      createMainWindow();
    } catch (error) {
      dialog.showErrorBox("Whiskey could not start", error.message || "A required local service failed to start.");
      app.quit();
    }
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0 && status.research === "ready") createMainWindow();
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });

  app.on("before-quit", (event) => {
    if (shutdownComplete) return;
    event.preventDefault();
    if (shutdownStarted) return;
    shutdownStarted = true;
    shutdownPromise = shutdownServices().finally(() => {
      shutdownComplete = true;
      app.quit();
    });
  });
}