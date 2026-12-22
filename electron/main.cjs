const { app, BrowserWindow, shell } = require('electron');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const mime = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.map': 'application/json',
};
function getHtmlSecurityHeaders() {
  return {
    'Content-Type': mime['.html'],
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': "default-src 'self'; script-src 'self' https://apis.google.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' https: wss:; frame-src 'self' https://www.google.com/recaptcha/ https://recaptcha.google.com/ https://*.firebaseapp.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none';"
  };
}

let server;

function startLocalServer() {
  const webRoot = path.join(app.getAppPath(), 'dist');
  server = http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch { res.writeHead(400).end(); return; }
    const relative = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(webRoot, relative);
    if (!filePath.startsWith(`${webRoot}${path.sep}`) && filePath !== path.join(webRoot, 'index.html')) { res.writeHead(403).end(); return; }
    fs.readFile(filePath, (error, data) => {
      if (error) {
        if (path.extname(relative)) { res.writeHead(404).end('Not found'); return; }
        fs.readFile(path.join(webRoot, 'index.html'), (fallbackError, html) => {
          if (fallbackError) { res.writeHead(500).end('TimendeX web build is missing'); return; }
          res.writeHead(200, getHtmlSecurityHeaders()).end(html);
        });
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const isHashedAsset = relative.startsWith('assets/') || relative.startsWith('assets\\');
      const headers = ext === '.html'
        ? getHtmlSecurityHeaders()
        : {
            'Content-Type': mime[ext] || 'application/octet-stream',
            'X-Content-Type-Options': 'nosniff',
            ...(isHashedAsset ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {})
          };
      res.writeHead(200, headers).end(data);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve(server.address().port));
  });
}

async function createWindow() {
  const port = await startLocalServer();
  const window = new BrowserWindow({
    width: 1440, height: 920, minWidth: 360, minHeight: 640,
    title: 'TimendeX', autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: true,
      spellcheck: false,
    },
  });
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://') || url.startsWith('mailto:')) shell.openExternal(url);
    return { action: 'deny' };
  });
  await window.loadURL(`http://localhost:${port}/`);
}

app.commandLine.appendSwitch('renderer-process-limit', '2');
app.whenReady().then(createWindow);
app.on('window-all-closed', () => { server?.close(); if (process.platform !== 'darwin') app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
