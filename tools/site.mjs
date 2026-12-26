// node tools/site.mjs [https://match-server]: copies the page and everything it loads into site/, ready for a plain web host such as Netlify.
// A plain web host cannot run matches. Give the address of a server started with `node server.mjs --online`; without one, only solo play and bots work.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const home = (process.argv[2] || '').replace(/\/+$/, ''); if (home && !/^https?:\/\/[\w.:-]+$/.test(home)) { console.error('That is not a web address: ' + home); process.exit(1); }
rmSync('site', { recursive: true, force: true }); mkdirSync('site'); for (const f of ['style.css', 'js', 'shared', 'vendor', 'assets']) cpSync(f, 'site/' + f, { recursive: true });
const page = readFileSync('index.html', 'utf8'), mark = '<meta name="match-server" content="">'; if (!page.includes(mark)) { console.error('index.html has lost its match-server line'); process.exit(1); } writeFileSync('site/index.html', page.replace(mark, `<meta name="match-server" content="${home}">`));
writeFileSync('site/_headers', '/*\n  X-Content-Type-Options: nosniff\n  Cache-Control: no-cache\n'); console.log('site/ is ready', home ? 'and plays on ' + home : 'for solo play and bots only');
