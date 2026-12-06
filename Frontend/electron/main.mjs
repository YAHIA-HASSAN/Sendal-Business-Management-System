import { app, BrowserWindow, dialog, ipcMain } from "electron";
import { fork } from "node:child_process";
import { createServer as createHttpServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { createReadStream } from "node:fs";
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const appDirectory = app.getAppPath();
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

let apiProcess;
let webServer;
let quitting = false;

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = createNetServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("تعذر تحديد منفذ محلي للتطبيق."));
        return;
      }
      const { port } = address;
      server.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

function createFrontendServer(outputDirectory) {
  return createHttpServer(async (request, response) => {
    let requestedPath;
    try {
      requestedPath = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname);
    } catch {
      response.writeHead(400).end("Bad request");
      return;
    }
    const candidate = path.resolve(outputDirectory, `.${requestedPath}`);
    const relativePath = path.relative(outputDirectory, candidate);
    const insideOutput = relativePath !== ".." && !relativePath.startsWith(`..${path.sep}`) && !path.isAbsolute(relativePath);
    let filePath = insideOutput ? candidate : path.join(outputDirectory, "index.html");
    try {
      if ((await stat(filePath)).isDirectory()) filePath = path.join(filePath, "index.html");
      await stat(filePath);
    } catch {
      filePath = path.join(outputDirectory, "index.html");
    }
    response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] ?? "application/octet-stream" });
    createReadStream(filePath).pipe(response);
  });
}

async function waitForApi(port) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (apiProcess?.exitCode !== null && apiProcess?.exitCode !== undefined) {
      throw new Error("توقف خادم البيانات أثناء بدء التطبيق.");
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(800) });
      if (response.ok) return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }
  throw new Error("لم يبدأ خادم البيانات. أغلق التطبيقات الأخرى وحاول مرة أخرى.");
}

async function startApplication() {
  const packaged = app.isPackaged;
  const apiDirectory = packaged ? path.join(process.resourcesPath, "mock-api") : path.resolve(currentDirectory, "..", "mock-api");
  const databasePath = path.join(app.getPath("userData"), "db.json");
  await mkdir(path.dirname(databasePath), { recursive: true });
  try {
    await stat(databasePath);
  } catch {
    await copyFile(path.join(apiDirectory, "db.json"), databasePath);
  }

  const apiPort = await findAvailablePort();
  const serverPath = path.join(apiDirectory, "server.mjs");
  apiProcess = fork(serverPath, [], {
    execPath: process.execPath,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      MOCK_API_DB_PATH: databasePath,
      MOCK_API_HOST: "127.0.0.1",
      MOCK_API_PORT: String(apiPort),
    },
    stdio: "ignore",
    windowsHide: true,
  });
  await waitForApi(apiPort);

  const outputDirectory = path.join(appDirectory, "dist");
  webServer = createFrontendServer(outputDirectory);
  await new Promise((resolve, reject) => {
    webServer.once("error", reject);
    webServer.listen(0, "127.0.0.1", resolve);
  });
  const webAddress = webServer.address();
  if (!webAddress || typeof webAddress === "string") throw new Error("تعذر تشغيل واجهة التطبيق.");

  const window = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 980,
    minHeight: 680,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      additionalArguments: [`--sendal-api=http://127.0.0.1:${apiPort}/api`],
      contextIsolation: true,
      nodeIntegration: false,
      preload: path.join(currentDirectory, "preload.cjs"),
      sandbox: true,
    },
  });
  ipcMain.handle("sendal:print-invoice", (event, contentHeight) => {
    if (event.sender !== window.webContents) throw new Error("طلب طباعة غير مصرح به.");
    const heightMicrons = Math.min(
      2_000_000,
      Math.max(60_000, Math.ceil((Number(contentHeight) * 25_400) / 96) + 6_000),
    );
    return new Promise((resolve, reject) => {
      window.webContents.print(
        {
          silent: false,
          printBackground: true,
          margins: { marginType: "none" },
          pageSize: { width: 80_000, height: heightMicrons },
        },
        (success, failureReason) => {
          if (success) resolve();
          else reject(new Error(failureReason || "تعذرت طباعة الإيصال."));
        },
      );
    });
  });
  window.once("ready-to-show", () => window.show());
  await window.loadURL(`http://127.0.0.1:${webAddress.port}`);
}

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) {
  app.quit();
} else {
  app.on("second-instance", () => BrowserWindow.getAllWindows()[0]?.focus());
  app.whenReady().then(startApplication).catch(async (error) => {
    await dialog.showMessageBox({ type: "error", title: "تعذر تشغيل Sendal", message: error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء التشغيل." });
    app.quit();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    quitting = true;
    apiProcess?.kill();
    webServer?.close();
  });
  app.on("will-quit", () => {
    if (!quitting) apiProcess?.kill();
  });
}
