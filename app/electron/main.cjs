const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");

const PROTOCOL = "devhub";
const indexFile = path.join(__dirname, "..", "dist", "index.html");
let win;

const findLink = (args) => args.find((a) => typeof a === "string" && a.startsWith(PROTOCOL + "://"));
const hashFor = (url) => "/auth?" + (url.split("?")[1] ?? "");

function createWindow(link) {
  win = new BrowserWindow({ width: 1200, height: 800, minWidth: 420, backgroundColor: "#0D1117", webPreferences: { contextIsolation: true } });
  Menu.setApplicationMenu(null);
  win.loadFile(indexFile, link ? { hash: hashFor(link) } : undefined);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // A second launch (e.g. from the verification page's devhub:// link) hands its link to the running window
  app.on("second-instance", (_e, argv) => {
    const link = findLink(argv);
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
    if (link) win.loadFile(indexFile, { hash: hashFor(link) });
  });
  app.whenReady().then(() => {
    if (app.isPackaged) app.setAsDefaultProtocolClient(PROTOCOL);
    createWindow(findLink(process.argv));
  });
  app.on("window-all-closed", () => app.quit());
}
