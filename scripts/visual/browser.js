'use strict';

// Opens the site in a headless Chrome, through its DevTools protocol, without any dependency.
// Used by scripts/visual-check.js and tests/layout.test.js.
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.ttf': 'font/ttf' };
const CHROME_PATHS = [
  process.env.CHROME_PATH,
  ...['PROGRAMFILES', 'PROGRAMFILES(X86)', 'LOCALAPPDATA'].filter(name => process.env[name]).map(name => path.join(process.env[name], 'Google/Chrome/Application/chrome.exe')),
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
];
const START_TIMEOUT = 30000, ANSWER_TIMEOUT = 30000, DECODE_TIMEOUT = 2000;
const SCREENSHOT_TRIES = 8;
const PROFILE_PREFIX = 'ptu-chrome-', ABANDONED_AFTER = 60 * 60 * 1000;

// Removes what makes two visits different: random draws, animations and the blinking caret.
const SAME_EVERY_TIME = `(() => {
  let seed = 1;
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  document.addEventListener('DOMContentLoaded', () => {
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}';
    document.head.append(style);
  });
})()`;

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const findChrome = () => CHROME_PATHS.find(file => file && fs.existsSync(file));

// Deletes the profiles of the runs that were interrupted: they couldn't do it themselves.
function removeAbandonedProfiles() {
  for (const name of fs.readdirSync(os.tmpdir()).filter(name => name.startsWith(PROFILE_PREFIX))) {
    const folder = path.join(os.tmpdir(), name);
    try { if (Date.now() - fs.statSync(folder).mtimeMs > ABANDONED_AFTER) fs.rmSync(folder, { recursive: true, force: true }); } catch {}
  }
}

// Fails when an answer doesn't come, as a check that waits for ever looks like a slow one.
function inTime(answer, what) {
  let timer;
  const late = new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error(`Chrome did not answer in ${ANSWER_TIMEOUT / 1000} s: ${what}`)), ANSWER_TIMEOUT); });
  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

// Serves a folder on a free local port.
async function serve(folder) {
  const server = http.createServer((request, response) => {
    const name = decodeURIComponent(request.url.split('?')[0]), file = path.join(folder, name === '/' ? 'index.html' : name);
    if (!file.startsWith(folder) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return response.writeHead(404).end();
    response.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    return fs.createReadStream(file).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  return server;
}

// Sends commands to Chrome and waits for their answers. `on` listens to one kind of event.
async function connect(url) {
  const socket = new WebSocket(url), waiting = new Map(), listeners = new Map();
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = () => reject(new Error('Chrome refused the connection.')); });
  let last = 0;
  socket.onmessage = event => {
    const { id, method, params, result, error } = JSON.parse(event.data);
    if (!id) return listeners.get(method)?.(params);
    const { resolve, reject } = waiting.get(id);
    waiting.delete(id);
    return error ? reject(new Error(error.message)) : resolve(result);
  };
  return {
    on: (method, listener) => listeners.set(method, listener),
    send: (method, params = {}) => inTime(new Promise((resolve, reject) => {
      waiting.set(++last, { resolve, reject });
      socket.send(JSON.stringify({ id: last, method, params }));
    }), `${method} ${(params.expression || '').slice(0, 200)}`),
    disconnect: () => socket.close()
  };
}

// Address of the page that Chrome opened, once it is ready.
async function pageAddress(profile) {
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (const end = Date.now() + START_TIMEOUT; Date.now() < end; await pause(100)) {
    const port = fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').split('\n')[0];
    if (!port) continue;
    const pages = await fetch(`http://127.0.0.1:${port}/json`).then(response => response.json()).catch(() => []);
    const page = pages.find(({ type }) => type === 'page');
    if (page) return page.webSocketDebuggerUrl;
  }
  throw new Error('Chrome did not start.');
}

/* Opens the site of a folder. Returns:
 * - run(expression): evaluates it in the page and returns its value
 * - load(save): reloads the page with this saved Trainer, or with a new one
 * - resize(width, height), settle(), send(method, params), close()
 * - screenshot({ full, isExpected }): isExpected(picture) says that a picture is right, so that a second one isn't needed
 * - errors: every exception of the page, and every file it asked for in vain */
async function openSite(folder) {
  const chrome = findChrome();
  if (!chrome) throw new Error('Google Chrome was not found. Set CHROME_PATH to its address.');
  const root = path.resolve(folder), server = await serve(root), origin = `http://127.0.0.1:${server.address().port}/`;
  removeAbandonedProfiles();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), PROFILE_PREFIX)), errors = [];
  // The sandbox of Chrome doesn't start on some CI runners. The only page opened there is this site.
  // Drawing without the graphics card, and with every picture decoded first, gives the same pixels each time.
  const options = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--hide-scrollbars', '--force-color-profile=srgb', '--disable-gpu', '--disable-checker-imaging', '--disable-partial-raster', '--disable-lcd-text', `--user-data-dir=${profile}`, ...(process.env.CI ? ['--no-sandbox'] : [])];
  const browser = spawn(chrome, [...options, 'about:blank'], { stdio: 'ignore' }), stopped = new Promise(resolve => browser.once('exit', resolve));
  let client;

  async function close() {
    // Asked to close, Chrome also stops its other processes, which would keep the files of the profile open.
    client?.send('Browser.close').catch(() => {});
    await Promise.race([stopped, pause(client ? 5000 : 0)]);
    client?.disconnect();
    browser.kill();
    server.closeAllConnections();
    server.close();
    // Windows keeps the files of the profile open for a moment. What is left goes with the temporary folder.
    try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 }); } catch {}
  }

  try {
    client = await connect(await pageAddress(profile));
    const { send, on } = client;
    let loaded = () => {};
    on('Page.loadEventFired', () => loaded());
    on('Runtime.exceptionThrown', ({ exceptionDetails }) => errors.push(exceptionDetails.exception?.description || exceptionDetails.text));
    on('Network.responseReceived', ({ response }) => { if (response.status >= 400) errors.push(`${response.status} ${response.url}`); });
    on('Page.javascriptDialogOpening', () => send('Page.handleJavaScriptDialog', { accept: true }));
    // Pictures of Pokémon come from another site: one local picture stands for them all, so that nothing depends on the network.
    const picture = fs.readFileSync(path.join(root, 'assets', 'logo', 'favicon.png')).toString('base64');
    on('Fetch.requestPaused', ({ requestId }) => send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'image/png' }, { name: 'Access-Control-Allow-Origin', value: '*' }], body: picture }));
    for (const domain of ['Page', 'Runtime', 'Network', 'DOM', 'CSS']) await send(`${domain}.enable`);
    await send('Fetch.enable', { patterns: [{ urlPattern: 'https://*' }] });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: SAME_EVERY_TIME });

    async function run(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (exceptionDetails) throw new Error(`${exceptionDetails.exception?.description || exceptionDetails.text}\nin ${expression.slice(0, 200)}`);
      return result.value;
    }
    // Waits until what was just asked is drawn.
    const settle = () => run('document.fonts.ready.then(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))).then(() => {})');
    // Pictures of the page and of its backgrounds are ready before a screenshot, or some would be missing from it.
    // Chrome sometimes never answers decode(), hence the limit. screenshot() makes sure that nothing is missing.
    const picturesReady = () => run(`(() => {
      const addresses = [...document.querySelectorAll('*')].flatMap(element => ['', '::before', '::after'].flatMap(part =>
        [...getComputedStyle(element, part).backgroundImage.matchAll(/url\\("([^"]+)"\\)/g)].map(match => match[1])));
      const backgrounds = [...new Set(addresses)].map(src => Object.assign(new Image(), { src }));
      const limit = new Promise(done => setTimeout(done, ${DECODE_TIMEOUT}));
      const decoded = [...document.images, ...backgrounds].map(image => image.decode().catch(() => {}));
      return Promise.race([Promise.all(decoded), limit]).then(() => {});
    })()`);
    async function go() {
      const done = new Promise(resolve => { loaded = resolve; });
      await send('Page.navigate', { url: origin });
      await inTime(done, 'loading the page');
      await settle();
    }
    async function load(save = null) {
      // The storage belongs to the address of the site: a page of it must be open to change it.
      if (await run('location.origin') !== new URL(origin).origin) await go();
      await run(`localStorage.clear();${save ? `localStorage.setItem(TRAINER_KEY, ${JSON.stringify(JSON.stringify(save))})` : ''}`);
      await go();
    }
    async function resize(width, height = 1000) {
      // The page redraws some panels on its resize event, which can come later than the new size.
      await run(`window.resized = innerWidth === ${width} && innerHeight === ${height} ? Promise.resolve() : new Promise(done => addEventListener('resize', () => done(), { once: true })); undefined`);
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await run('window.resized');
      await settle();
    }
    // Makes the window as high as the page. Some parts follow the height of the window, so the page can grow once with it.
    async function showWholePage() {
      for (let pass = 0; pass < 2; pass++) {
        const [width, height, pageHeight] = await run('[innerWidth, innerHeight, document.documentElement.scrollHeight]');
        if (pageHeight !== height) await resize(width, pageHeight);
      }
    }
    async function screenshot({ full = false, isExpected = () => false } = {}) {
      if (!full) return stablePicture(isExpected);
      const [width, height] = await run('[innerWidth, innerHeight]');
      // Chrome has an option to go beyond the window, but it draws the page again for each picture, and often misses some parts.
      await showWholePage();
      const picture = await stablePicture(isExpected);
      await resize(width, height);
      return picture;
    }
    // Two identical pictures in a row mean that nothing is missing.
    async function stablePicture(isExpected) {
      await picturesReady();
      await settle();
      let previous;
      for (let attempt = 0; attempt < SCREENSHOT_TRIES; attempt++) {
        const { data } = await send('Page.captureScreenshot');
        const picture = Buffer.from(data, 'base64');
        if (data === previous || isExpected(picture)) return picture;
        previous = data;
        // The first tries follow each other, as nearly every page is right at once. Then Chrome gets more and more time to draw.
        await pause(attempt * 100);
      }
      throw new Error('The page never looks the same twice.');
    }
    return { run, load, resize, screenshot, settle, send, errors, close };
  } catch (error) {
    await close();
    throw error;
  }
}

module.exports = { openSite, findChrome };
