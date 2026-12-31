import puppeteer from 'puppeteer-core';
const CHROME = '/usr/bin/google-chrome';
const KBPS = Number(process.env.KBPS || 9);
const URL = process.argv[2] || 'https://ayadatihalan.com/';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const cdp = await page.target().createCDPSession();
await cdp.send('Network.enable');
await cdp.send('Network.setCacheDisabled', { cacheDisabled: true });
await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 300,
  downloadThroughput: Math.round(KBPS * 1024), uploadThroughput: Math.round(KBPS * 512) });
const t0 = Date.now();
await page.goto(URL, { waitUntil: 'load', timeout: 100000 }).catch((e) => console.log('NAV', e.message));
const loadedMs = Date.now() - t0;
await new Promise((r) => setTimeout(r, 3000));
const data = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0] || {};
  const paints = performance.getEntriesByType('paint').map((p) => ({ n: p.name, t: Math.round(p.startTime) }));
  const res = performance.getEntriesByType('resource').map((r) => ({ u: r.name.replace(location.origin, ''), t: r.initiatorType, size: r.transferSize || r.encodedBodySize || 0, dur: Math.round(r.duration) }));
  return { nav: { ttfb: Math.round(nav.responseStart || 0), dcl: Math.round(nav.domContentLoadedEventEnd || 0), load: Math.round(nav.loadEventEnd || 0), transfer: nav.transferSize || 0 }, paints, res };
});
const g = {}; const add = (k, v) => { g[k] = (g[k] || 0) + v; };
add('HTML', data.nav.transfer);
for (const r of data.res) {
  const t = r.t === 'script' ? 'JS' : r.t === 'stylesheet' ? 'CSS' : r.t === 'img' ? 'IMG' : r.t === 'font' ? 'FONT' : /\.(woff2?|ttf)$/i.test(r.u) ? 'FONT' : 'OTHER';
  add(t, r.size);
}
const total = Object.values(g).reduce((a, b) => a + b, 0);
console.log('URL', URL, '| throttle', KBPS, 'KB/s');
console.log('NAV loaded in', loadedMs, 'ms | timings', JSON.stringify(data.nav));
console.log('PAINTS', JSON.stringify(data.paints));
console.log('BYTES', JSON.stringify(g), '| TOTAL', total, '=', (total / 1024).toFixed(0), 'KB');
console.log('download alone at', KBPS, 'KB/s =', (total / (KBPS * 1024)).toFixed(1), 's');
for (const r of data.res.slice().sort((a, b) => b.size - a.size).slice(0, 10)) console.log('TOP', r.size, r.t, r.u);
await browser.close();
