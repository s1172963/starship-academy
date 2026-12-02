// Real play-through smoke test for Starship Academy.
// Clicks "运行积木程序" once and lets the LOADED DEMO drive combat on its own
// (start -> wait for fight -> 前进 -> three-hit combo -> kick). Verifies the
// cutscene reaches the fight and Doom's HP actually drops from block execution.
import http from 'http';
import fs from 'fs';
import path from 'path';
import puppeteer from 'puppeteer-core';

const PORT = 8881;
const ROOT = path.resolve('build');
const CHROME = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const server = http.createServer((req, res) => {
    const file = path.join(ROOT, req.url === '/' ? '/starship.html' : req.url.slice(1));
    if (!fs.existsSync(file)) { res.statusCode = 404; res.end('missing'); return; }
    const ext = path.extname(file);
    const type = ext === '.html' ? 'text/html' : ext === '.js' ? 'application/javascript' :
        ext === '.css' ? 'text/css' : 'application/octet-stream';
    res.writeHead(200, {'Content-Type': type});
    res.end(fs.readFileSync(file));
});

(async () => {
    await new Promise(res => server.listen(PORT, res));
    try {
        const browser = await puppeteer.launch({
            executablePath: CHROME,
            headless: 'new',
            args: ['--no-sandbox', '--disable-gpu', '--disable-web-security',
                   '--use-gl=swiftshader', '--disable-features=site-per-process']
        });
        const page = await browser.newPage();
        const captured = [];
        page.on('pageerror', e => captured.push(String(e)));
        page.on('console', m => { if (m.type() === 'error') captured.push(m.text()); });

        await page.goto(`http://localhost:${PORT}/starship.html`, {waitUntil: 'domcontentloaded', timeout: 60000});
        await page.waitForFunction(() => window.__SA_READY === true, {timeout: 30000});
        const info = await page.evaluate(() => window.__SA_INFO);

        const clickRun = () => page.evaluate(() => {
            const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.indexOf('运行积木程序') >= 0);
            if (b) { b.click(); return true; }
            return false;
        });

        await clickRun();

        // The run now first shows the embedded real-starship demo overlay. Confirm it appears, then skip.
        let overlayAppeared = false;
        try {
            await page.waitForFunction(() => !!document.querySelector('.sa-rocket-demo iframe'), {timeout: 5000});
            overlayAppeared = true;
        } catch (e) { overlayAppeared = false; }
        await page.evaluate(() => {
            const b = Array.from(document.querySelectorAll('button')).find(x => x.textContent.indexOf('跳过') >= 0);
            if (b) b.click();
        });

        // Wait for the intro to finish and the fight to begin.
        const fightState = await page.waitForFunction(
            () => window.__SA_STATE && window.__SA_STATE() && window.__SA_STATE().phase === 'fight',
            {timeout: 40000}
        ).then(() => page.evaluate(() => window.__SA_STATE())).catch(() => null);

        const hpBefore = fightState ? fightState.doomHp : null;

        // Let the demo's own blocks (move + combo) execute after fight starts.
        await new Promise(r => setTimeout(r, 3500));

        const afterState = await page.evaluate(() => window.__SA_STATE ? window.__SA_STATE() : null).catch(() => null);
        const errors = await page.evaluate(() => window.__SA_ERRORS.slice());
        const canvasOk = await page.evaluate(() => !!document.querySelector('canvas'));

        console.log('SMOKE_RESULT', JSON.stringify({
            ok: true,
            info,
            rocketOverlayAppeared: overlayAppeared,
            fightReached: !!fightState && fightState.phase === 'fight',
            fightStateAtStart: fightState,
            doomHpBefore: hpBefore,
            doomHpAfterDemo: afterState ? afterState.doomHp : null,
            demoDealtDamage: hpBefore != null && afterState ? afterState.doomHp < hpBefore : null,
            roundTimer: afterState ? afterState.roundTimer : null,
            thorHp: afterState ? afterState.thorHp : null,
            result: afterState ? afterState.result : null,
            errors,
            consoleErrors: captured,
            canvasPresent: canvasOk
        }, null, 2));

        await browser.close();
    } catch (e) {
        console.log('SMOKE_RESULT', JSON.stringify({ok: false, fatal: String(e)}));
    } finally {
        server.close();
    }
})();
