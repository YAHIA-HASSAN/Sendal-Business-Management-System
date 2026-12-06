const { contextBridge, ipcRenderer } = require("electron");

const apiArgument = process.argv.find((argument) => argument.startsWith("--sendal-api="));
const apiBase = apiArgument?.slice("--sendal-api=".length);

contextBridge.exposeInMainWorld("sendalDesktop", {
  apiBase: apiBase || "/api",
  printInvoice: (contentHeight) => ipcRenderer.invoke("sendal:print-invoice", contentHeight),
});
