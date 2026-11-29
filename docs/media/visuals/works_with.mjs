// Builds docs/media/works-with.svg, the README's "Works with" row: node docs/media/visuals/works_with.mjs (needs the extension workspace's Playwright).
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
const LOGOS = new URL('../logos', import.meta.url).pathname; const GEMINI = join(LOGOS, 'gemini.svg'); const OUT = new URL('../works-with.svg', import.meta.url).pathname;
const require = createRequire(join(process.env.HOME, 'Downloads/Sieve/extension/package.json'));
const { chromium } = require('@playwright/test');

const d = (f) => /<path[^>]* d="([^"]+)"/.exec(readFileSync(join(LOGOS, f), 'utf8'))[1];
const prefixIds = (svg, p) => svg.replace(/id="([^"]+)"/g, `id="${p}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${p}$1)`);
const gem = readFileSync(GEMINI, 'utf8');
const gemInner = prefixIds(gem.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, ''), 'gm');
const items = [
  { name: 'Claude', box: '0 0 24 24', body: `<path fill="#D97757" d="${d('claude.svg')}"/>` },
  { name: 'ChatGPT', box: '105 105 400 400', body: `<path fill="#000" fill-rule="evenodd" clip-rule="evenodd" d="${d('openai.svg')}"/>` },
  { name: 'Cursor', box: '0 0 24 24', body: `<path fill="#000" d="${d('cursor.svg')}"/>` },
  { name: 'Gemini CLI', box: '0 0 296 298', body: gemInner },
  { name: 'GitHub Copilot', box: '0 0 24 24', body: `<path fill="#000" d="${d('copilot.svg')}"/>` },
  { name: 'Windsurf', box: '0 0 24 24', body: `<path fill="#000" d="${d('windsurf.svg')}"/>` },
];
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif";
const b = await chromium.launch(); const p = await b.newPage();
const widths = await p.evaluate(([names, font]) => { const c = document.createElement('canvas').getContext('2d');
  const m = (t, w) => { c.font = `${w} 15px ${font}`; return c.measureText(t).width; };
  return { lead: m('Works with', 600), tail: m('and any MCP client', 400), names: names.map((n) => m(n, 400)) }; }, [items.map((i) => i.name), FONT]);
const H = 48, ICON = 20, GAP_ICON = 8, GAP = 20, PAD = 18, cy = H / 2;
let x = PAD, body = '';
body += `<text x="${x}" y="${cy + 5}" font-size="15" font-weight="600" fill="#1f2328">Works with</text>`; x += widths.lead + GAP;
items.forEach((it, i) => {
  body += `<svg x="${x}" y="${cy - ICON / 2}" width="${ICON}" height="${ICON}" viewBox="${it.box}">${it.body}</svg>`; x += ICON + GAP_ICON;
  body += `<text x="${x}" y="${cy + 5}" font-size="15" fill="#1f2328">${it.name}</text>`; x += widths.names[i] + GAP;
});
body += `<text x="${x}" y="${cy + 5}" font-size="15" fill="#57606a">and any MCP client</text>`; x += widths.tail + PAD;
const W = Math.ceil(x);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}" role="img" aria-label="Works with Claude, ChatGPT, Cursor, Gemini CLI, GitHub Copilot, Windsurf and any MCP client">`
  + `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" rx="${H / 2}" fill="#ffffff" stroke="#d0d7de"/>${body}</svg>`;
writeFileSync(OUT, svg);
await p.setViewportSize({ width: W + 40, height: H + 40 }); await p.setContent(`<body style="margin:20px;background:#f6f8fa">${svg}</body>`);
await b.close();
console.log('width', W);
