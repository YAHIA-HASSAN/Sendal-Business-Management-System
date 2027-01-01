import { app, BrowserWindow, dialog, ipcMain, safeStorage, utilityProcess } from "electron";
import { createServer as createHttpServer } from "node:http";
import { createReadStream, mkdirSync } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { receiptDocument } from "./receipt-print.mjs";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const appDirectory = app.getAppPath();
const contentTypes = { ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8", ".ico": "image/x-icon", ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".woff": "font/woff", ".woff2": "font/woff2" };
const windowsAppData = app.getPath("appData");
const sendalUserData = path.join(windowsAppData, "Sendal Business Management");
mkdirSync(sendalUserData, { recursive: true });
app.setPath("userData", sendalUserData);
const backendDirectory = app.isPackaged
  ? path.join(process.resourcesPath, "backend")
  : path.resolve(currentDirectory, "../.desktop-backend");
const activeDatabasePath = path.join(app.getPath("userData"), "sendal.sqlite");
const legacyDatabasePath = path.join(windowsAppData, "Sendal", "sendal.sqlite");
const secureConfigPath = path.join(app.getPath("userData"), "application.secure");

let webServer;
let apiProcess;
let setupWindow;
let mainWindow;
let apiBase;
let jwtSecret;

function createFrontendServer(outputDirectory) {
  return createHttpServer(async (request, response) => {
    let requestedPath;
    try { requestedPath = decodeURIComponent(new URL(request.url ?? "/", "http://localhost").pathname); }
    catch { response.writeHead(400).end("Bad request"); return; }
    const candidate = path.resolve(outputDirectory, `.${requestedPath}`);
    const relativePath = path.relative(outputDirectory, candidate);
    const insideOutput = relativePath !== ".." && !relativePath.startsWith(`..${path.sep}`) && !path.isAbsolute(relativePath);
    let filePath = insideOutput ? candidate : path.join(outputDirectory, "index.html");
    try {
      if ((await stat(filePath)).isDirectory()) filePath = path.join(filePath, "index.html");
      await stat(filePath);
    } catch { filePath = path.join(outputDirectory, "index.html"); }
    response.writeHead(200, { "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] ?? "application/octet-stream" });
    createReadStream(filePath).pipe(response);
  });
}

async function runDatabaseCommand(action, sourcePath = legacyDatabasePath) {
  const databaseTool = path.join(backendDirectory, "src", "db", "desktop-database.js");
  const databaseRunner = path.join(currentDirectory, "database-runner.cjs");
  const stagingPath = `${activeDatabasePath}.initializing`;
  if (action !== "inspect") {
    await stat(activeDatabasePath).then(() => { throw new Error("قاعدة Sendal مهيأة بالفعل."); }).catch((error) => {
      if (error?.code !== "ENOENT") throw error;
    });
    await rm(stagingPath, { force: true }).catch(() => {});
    await rm(`${stagingPath}-wal`, { force: true }).catch(() => {});
    await rm(`${stagingPath}-shm`, { force: true }).catch(() => {});
  }
  return new Promise((resolve, reject) => {
    const child = utilityProcess.fork(databaseRunner, [databaseTool, action, sourcePath], {
      cwd: backendDirectory,
      env: { ...process.env, DATABASE_PATH: action === "inspect" ? ":memory:" : stagingPath, SENDAL_DESKTOP_DATABASE_TOOL: "1" },
      stdio: "pipe",
      serviceName: "Sendal database setup",
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (data) => { stdout += data; });
    child.stderr.setEncoding("utf8").on("data", (data) => { stderr += data; });
    child.once("error", (_type, _location, report) => reject(new Error(report || "تعذر تشغيل أداة قاعدة البيانات.")));
    child.once("exit", async (code) => {
      if (code !== 0) {
        reject(new Error(stderr.trim() || stdout.trim() || "تعذر إعداد قاعدة البيانات."));
        return;
      }
      try {
        const result = JSON.parse(stdout);
        if (action !== "inspect") {
          await mkdir(path.dirname(activeDatabasePath), { recursive: true });
          await rename(stagingPath, activeDatabasePath);
        }
        resolve(result);
      } catch (error) {
        if (action !== "inspect") {
          await rm(stagingPath, { force: true }).catch(() => {});
          await rm(`${stagingPath}-wal`, { force: true }).catch(() => {});
          await rm(`${stagingPath}-shm`, { force: true }).catch(() => {});
        }
        reject(error);
      }
    });
  });
}

async function getJwtSecret() {
  if (jwtSecret) return jwtSecret;
  try {
    if (!safeStorage.isEncryptionAvailable()) throw new Error("حماية إعدادات التطبيق غير متاحة على هذا الجهاز.");
    const stored = safeStorage.decryptString(await readFile(secureConfigPath));
    jwtSecret = JSON.parse(stored).jwtSecret;
    if (jwtSecret) return jwtSecret;
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
  }
  jwtSecret = randomBytes(48).toString("base64url");
  if (safeStorage.isEncryptionAvailable()) {
    await mkdir(path.dirname(secureConfigPath), { recursive: true });
    await writeFile(secureConfigPath, safeStorage.encryptString(JSON.stringify({ jwtSecret })), { mode: 0o600 });
  }
  return jwtSecret;
}

async function startLocalApi() {
  if (apiProcess) return apiBase;
  const scriptPath = path.join(backendDirectory, "src", "server.js");
  let launchError;
  let childExited = false;
  const child = utilityProcess.fork(scriptPath, [], {
    cwd: backendDirectory,
    env: { ...process.env, DATABASE_PATH: activeDatabasePath, JWT_SECRET: await getJwtSecret(), PORT: "3001", FRONTEND_ORIGIN: "" },
    stdio: "ignore",
    serviceName: "Sendal API",
  });
  apiProcess = child;
  child.once("error", (_type, _location, report) => { launchError = new Error(report || "تعذر تشغيل خادم Sendal."); });
  child.once("exit", () => { childExited = true; if (apiProcess === child) apiProcess = undefined; });
  apiBase = "http://127.0.0.1:3001/api";
  for (let attempt = 0; attempt < 40; attempt += 1) {
    if (launchError || childExited) break;
    try {
      const response = await fetch(`${apiBase}/health`, { signal: AbortSignal.timeout(500) });
      const health = await response.json();
      if (response.ok && health.status === "ok" && health.mode === "sqlite") return apiBase;
    } catch { /* Wait for the local API process to finish starting. */ }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  if (apiProcess === child) apiProcess = undefined;
  child.kill();
  throw new Error("تعذر تشغيل خادم Sendal على المنفذ 3001. تأكد من عدم استخدامه بواسطة برنامج آخر ثم أعد المحاولة.");
}

async function openMainWindow(frontendPort) {
  mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 980, minHeight: 680, show: false, autoHideMenuBar: true,
    webPreferences: { additionalArguments: [`--sendal-api=${apiBase}`], contextIsolation: true, nodeIntegration: false, preload: path.join(currentDirectory, "preload.cjs"), sandbox: true },
  });
  ipcMain.removeHandler("sendal:print-invoice");
  ipcMain.handle("sendal:print-invoice", async (event, receipt) => {
    if (event.sender !== mainWindow.webContents) throw new Error("طلب طباعة غير مصرح به.");
    if (!receipt || !Number.isSafeInteger(receipt.number) || !Array.isArray(receipt.items) || !Array.isArray(receipt.payments)) throw new Error("بيانات الإيصال غير صالحة.");
    const printWindow = new BrowserWindow({ show: false, width: 302, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    try {
      await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptDocument(receipt))}`);
      await printWindow.webContents.executeJavaScript("document.fonts.ready.then(() => true)");
      const contentHeight = await printWindow.webContents.executeJavaScript("Math.ceil(document.querySelector('main').getBoundingClientRect().height)");
      // Chromium measures CSS pixels at 96 dpi. The receipt includes its own padding.
      const heightMicrons = Math.ceil(contentHeight * 25_400 / 96) + 2_000;
      if (!Number.isFinite(heightMicrons) || heightMicrons <= 0) throw new Error("تعذر حساب طول الإيصال.");
      await new Promise((resolve, reject) => printWindow.webContents.print({ silent: false, printBackground: true, margins: { marginType: "none" }, pageSize: { width: 80_000, height: heightMicrons } }, (success, reason) => success ? resolve() : reject(new Error(reason || "تعذرت طباعة الإيصال."))));
    } finally {
      if (!printWindow.isDestroyed()) printWindow.destroy();
    }
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  await mainWindow.loadURL(`http://127.0.0.1:${webServer.address().port}`);
  setupWindow?.close();
  setupWindow = undefined;
}

async function completeDatabaseSetup(action) {
  if (action !== "fresh" && action !== "import") throw new Error("اختيار قاعدة البيانات غير صالح.");
  if (action === "import") {
    const source = await runDatabaseCommand("inspect", legacyDatabasePath);
    if (!source.compatible) throw new Error(source.reason || "لم يتم العثور على قاعدة Sendal متوافقة.");
    if (path.resolve(legacyDatabasePath).toLowerCase() === path.resolve(activeDatabasePath).toLowerCase()) throw new Error("ملف المصدر هو نفسه ملف قاعدة Sendal الجديدة.");
  }
  await runDatabaseCommand(action, legacyDatabasePath);
  await startLocalApi();
  const address = webServer.address();
  if (!address || typeof address === "string") throw new Error("تعذر تشغيل واجهة التطبيق.");
  await openMainWindow(address.port);
}

async function openSetupWindow() {
  setupWindow = new BrowserWindow({ width: 620, height: 600, resizable: false, show: false, autoHideMenuBar: true, title: "إعداد Sendal", webPreferences: { preload: path.join(currentDirectory, "setup-preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true } });
  ipcMain.handle("sendal:inspect-old-database", (event) => {
    if (event.sender !== setupWindow?.webContents) throw new Error("طلب غير مصرح به.");
    return runDatabaseCommand("inspect", legacyDatabasePath);
  });
  ipcMain.handle("sendal:choose-database", async (event, action) => {
    if (event.sender !== setupWindow?.webContents) throw new Error("طلب غير مصرح به.");
    try { return await completeDatabaseSetup(action); }
    catch (error) { throw new Error(error instanceof Error ? error.message : "تعذر إعداد قاعدة البيانات."); }
  });
  setupWindow.once("ready-to-show", () => setupWindow?.show());
  await setupWindow.loadFile(path.join(currentDirectory, "setup.html"));
}

async function startApplication() {
  if (process.argv.includes("--sqlite-smoke")) return runElectronSQLiteSmoke();
  const outputDirectory = path.join(appDirectory, "dist");
  webServer = createFrontendServer(outputDirectory);
  await new Promise((resolve, reject) => { webServer.once("error", reject); webServer.listen(0, "127.0.0.1", resolve); });

  try {
    await stat(activeDatabasePath);
    await startLocalApi();
    await openMainWindow(webServer.address().port);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
    await openSetupWindow();
  }
}

async function runElectronSQLiteSmoke() {
  const smokePath = path.join(app.getPath("temp"), `sendal-electron-smoke-${randomBytes(8).toString("hex")}.sqlite`);
  const helperPath = path.join(backendDirectory, "src", "db", "desktop-database.js");
  const child = utilityProcess.fork(path.join(currentDirectory, "database-runner.cjs"), [helperPath, "fresh", legacyDatabasePath], {
    cwd: backendDirectory,
    env: { ...process.env, DATABASE_PATH: smokePath, SENDAL_DESKTOP_DATABASE_TOOL: "1" },
    stdio: "pipe",
    serviceName: "Sendal SQLite smoke test",
  });
  let stdout = "";
  let stderr = "";
  child.stdout?.setEncoding("utf8").on("data", (value) => { stdout += value; });
  child.stderr?.setEncoding("utf8").on("data", (value) => { stderr += value; });
  const code = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      child.kill();
      reject(new Error("انتهت مهلة تشغيل SQLite داخل Electron."));
    }, 15_000);
    child.once("error", (_type, _location, report) => {
      clearTimeout(timeout);
      reject(new Error(report || "تعذر تشغيل عملية SQLite في Electron."));
    });
    child.once("exit", (exitCode) => {
      clearTimeout(timeout);
      resolve(exitCode);
    });
  }).catch((error) => {
    stderr ||= error instanceof Error ? error.message : "تعذر تشغيل SQLite داخل Electron.";
    return -1;
  });
  await rm(smokePath, { force: true }).catch(() => {});
  await rm(`${smokePath}-wal`, { force: true }).catch(() => {});
  await rm(`${smokePath}-shm`, { force: true }).catch(() => {});
  if (code !== 0 || !stdout.includes('"ok":true')) {
    console.error(`SQLite utility exit=${String(code)} stdout=${stdout} stderr=${stderr}`);
    app.exit(1);
    return;
  }
  app.exit(0);
}

const hasLock = app.requestSingleInstanceLock();
if (!hasLock) app.quit();
else {
  app.on("second-instance", () => BrowserWindow.getAllWindows()[0]?.focus());
  app.whenReady().then(startApplication).catch(async (error) => {
    await dialog.showMessageBox({ type: "error", title: "تعذر تشغيل Sendal", message: error instanceof Error ? error.message : "حدث خطأ غير متوقع أثناء التشغيل." });
    app.quit();
  });
  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => { webServer?.close(); apiProcess?.kill(); });
}
