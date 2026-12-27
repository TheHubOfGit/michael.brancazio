import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { getPublicResume } from '../src/server/services/resume';

// Problems the site has today, by axe rule and element. They are printed on every run; anything else fails.
// Remove an entry once it is fixed.
const KNOWN_ISSUES = {
    // Site colors below the 4.5:1 contrast guideline.
    'color-contrast': '.filter-keyword, .skill-tag, .card-section-title, .experience-title.project-link'
};

const port = process.env.BROWSER_TEST_PORT || '4179';
const origin = `http://127.0.0.1:${port}`;
const preview = spawn(process.execPath, ['scripts/serve-site.mjs'], {
    env: { ...process.env, PORT: port }, stdio: ['ignore', 'pipe', 'pipe']
});
let output = '';
preview.stdout.on('data', data => { output += data; });
preview.stderr.on('data', data => { output += data; });
let browser;

try {
    for (let attempt = 0; attempt < 100; attempt++) {
        if (preview.exitCode !== null) throw new Error(`Preview failed: ${output}`);
        if (output.includes('Portfolio preview:')) break;
        if (attempt === 99) throw new Error(`Preview did not start: ${output}`);
        await delay(50);
    }
    browser = await chromium.launch({
        headless: true,
        ...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH } : {})
    });
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/googletagmanager.com/**', route => route.fulfill({ body: '' }));
    let calls = 0;
    let releaseResume;
    let resumeReady = Promise.resolve();
    let releaseFirstResponse;
    const firstResponse = new Promise(resolve => { releaseFirstResponse = resolve; });
    await page.route(url => url.hostname.endsWith('.workers.dev') || url.port === '8787', async route => {
        // Every visit loads the résumé data, which replaces the cards in the HTML. That is not an AI call.
        if (new URL(route.request().url()).pathname === '/api/resume') {
            await resumeReady;
            return route.fulfill({ json: getPublicResume('portfolio'), headers: { 'Access-Control-Allow-Origin': '*' } });
        }
        calls++;
        if (calls === 1) await firstResponse;
        await route.fulfill({ json: { response: '**Test reply**\n- one\n- two' }, headers: { 'Access-Control-Allow-Origin': '*' } });
    });
    // The intro types out a command, then waits for Enter or a click.
    await page.goto(`${origin}/index.html`);
    await page.getByText('(Press enter)').waitFor();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/main.html');
    // Hold the résumé data back, to choose a filter before the cards are replaced.
    resumeReady = new Promise(resolve => { releaseResume = resolve; });
    await page.goto(`${origin}/main.html?show=lol`);
    await page.locator('.integrated-chatbot.visible').waitFor();
    assert.equal(calls, 0, 'loading the portfolio must not call the AI service');
    assert.equal(await page.locator('iframe[src]').count(), 0, 'project frames start unloaded');

    const python = page.locator('.filter-keyword[data-keyword="Python"]');
    await python.click();
    releaseResume();
    await page.waitForFunction(() => window.__PORTFOLIO_RESUME_DATA__);
    assert.equal(await python.getAttribute('aria-pressed'), 'true');
    assert.ok(await page.locator('#current-experience-container .highlight').count() > 0, 'a filter must survive the résumé data arriving');
    for (const button of await page.locator('.filter-keyword').all()) {
        await button.click();
        const keyword = await button.getAttribute('data-keyword');
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        assert.ok(await page.locator('.experience-card .highlight, .card .highlight').count() > 0, `${keyword} must highlight something`);
        console.log(`Filter ${keyword}: ${await page.locator('.highlight').count()} highlights`);
    }
    await page.locator('#clear-filter-btn').click();
    assert.equal(await page.locator('.highlight').count(), 0);

    const project = page.locator('[data-modal-target="flowfield-modal"]');
    await project.click();
    assert.equal(await page.locator('#flowfield-modal').getAttribute('aria-hidden'), 'false');
    assert.equal(await page.locator('#flowfield-modal iframe').getAttribute('src'), 'flowfield-simulation.html');
    assert.equal(await page.locator('#portfolio-content').evaluate(element => element.inert), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#flowfield-modal iframe').getAttribute('src'), 'about:blank');
    assert.equal(await project.evaluate(element => element === document.activeElement), true);
    assert.equal(await page.locator('#portfolio-content').evaluate(element => element.inert), false);

    await page.locator('#chat-input').fill('What does Michael do?');
    await page.locator('#chat-input').press('Enter');
    await page.locator('#chat-input').fill('A draft for later');
    await page.locator('#chat-input').press('Enter');
    releaseFirstResponse();
    await page.locator('#response-content').getByText('Test reply').waitFor();
    assert.equal(calls, 1, 'Enter must not submit another request while one is pending');
    assert.equal(await page.locator('#chat-input').inputValue(), 'A draft for later');
    assert.equal(await page.locator('#response-content li').count(), 2);

    for (const width of [1440, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate(() => window.scrollTo(0, 0));
        for (const theme of ['light', 'dark']) {
            await page.evaluate(theme => document.body.classList.toggle('dark-mode', theme === 'dark'), theme);
            await delay(300); // let the colors settle
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, `${width}px overflow`);
            const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
            const problems = [];
            const known = {};
            for (const { id, nodes } of violations) {
                for (const { target } of nodes) {
                    const isKnown = KNOWN_ISSUES[id] && await page.locator(target[0]).first().evaluate((element, list) => element.matches(list), KNOWN_ISSUES[id]);
                    if (isKnown) known[id] = (known[id] || 0) + 1;
                    else problems.push(`${id}: ${target.join(' ')}`);
                }
            }
            assert.deepEqual(problems, [], `${width}px ${theme} accessibility`);
            for (const [id, count] of Object.entries(known)) console.log(`KNOWN ${id}: ${count} elements at ${width}px, ${theme}`);
        }
        console.log(`PASS layout and accessibility: ${width}px, both themes`);
    }
    await page.locator('#chatbot-fab').click();
    await page.locator('#chatbot-input').fill('Mobile question');
    await page.locator('#chatbot-send').click();
    await page.locator('#mobile-response-content').getByText('Test reply').waitFor();
    assert.equal(calls, 2);
    const { violations } = await new AxeBuilder({ page }).include('#mobile-chatbot-modal').withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    assert.deepEqual(violations.map(({ id }) => id), []);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#chatbot-fab').evaluate(element => element === document.activeElement), true);
    assert.deepEqual(errors, [], 'no uncaught page errors');

    await mkdir('test-results/browser', { recursive: true });
    await page.screenshot({ path: 'test-results/browser/mobile.png' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: 'test-results/browser/desktop.png' });
    await page.emulateMedia({ media: 'print' });
    assert.equal(await page.locator('.card-scrollable-content').evaluateAll(elements => elements.filter(element =>
        element.scrollHeight > element.clientHeight + 2 && getComputedStyle(element).overflowY !== 'visible'
    ).length), 0, 'print layout must expose all card content');
    await page.pdf({ path: 'test-results/browser/portfolio.pdf', format: 'A4', printBackground: true });
    await context.close();

    // The theme changes when the lamp chain is pulled down far enough. It is the only theme switch,
    // so it must also work with reduced motion.
    for (const reducedMotion of ['no-preference', 'reduce']) {
        const chainContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion });
        const chainPage = await chainContext.newPage();
        await chainPage.route('**/googletagmanager.com/**', route => route.fulfill({ body: '' }));
        await chainPage.route(url => url.hostname.endsWith('.workers.dev') || url.port === '8787', route => route.fulfill({ status: 404, body: '' }));
        await chainPage.goto(`${origin}/main.html`);
        assert.equal(await chainPage.evaluate(() => document.body.classList.contains('dark-mode')), true, 'dark theme by default');
        // Wait for the chain to hang still, then find its lowest drawn point.
        let chainEnd = 0;
        for (let previous = -1; !chainEnd || chainEnd !== previous;) {
            previous = chainEnd;
            await delay(300);
            chainEnd = await chainPage.locator('#chain-container canvas').evaluate(canvas => {
                const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
                let pixel = data.length - 1;
                while (pixel > 0 && data[pixel] < 100) pixel -= 4;
                return Math.floor(pixel / 4 / canvas.width) * canvas.offsetHeight / canvas.height;
            });
        }
        const chain = await chainPage.locator('#chain-container').boundingBox();
        const grab = { x: chain.x + chain.width / 2, y: chain.y + chainEnd - 7 };
        await chainPage.mouse.move(grab.x, grab.y);
        await chainPage.mouse.down();
        await delay(150); // the physics engine needs a few frames to take hold
        await chainPage.mouse.move(grab.x, grab.y + 170, { steps: 10 });
        await chainPage.waitForFunction(() => !document.body.classList.contains('dark-mode'), null, { timeout: 5000 });
        await chainPage.mouse.up();
        assert.equal(await chainPage.evaluate(() => localStorage.getItem('theme')), 'light', `chain with reduced motion: ${reducedMotion}`);
        await chainContext.close();
    }

    // The portfolio's content must be readable when scripts are unavailable.
    const noScript = await browser.newContext({ javaScriptEnabled: false });
    const basicPage = await noScript.newPage();
    await basicPage.goto(`${origin}/main.html`);
    assert.equal(await basicPage.locator('h1').textContent(), 'Michael Brancazio');
    assert.ok(await basicPage.locator('.experience-title').first().isVisible());
    await noScript.close();
    console.log('PASS intro, theme, filters, lazy frames, modal focus, chat concurrency, Markdown, mobile chat, and no-JavaScript content');
} finally {
    await browser?.close();
    preview.kill();
}
