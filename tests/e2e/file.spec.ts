import { expect, test } from '@playwright/test';
import { pathToFileURL } from 'node:url';
// The office folder opened with a double click on app/index.html, with no server: FILE_APP=<the app folder> npx playwright test file
const app = process.env.FILE_APP;
const SCREENS = ['/', '/authorities', '/authority/israel-police', '/compare?ids=ministry-of-health,ministry-of-education,haifa', '/explore', '/times', '/refusals', '/complaints', '/court?q=מצלמות', '/answers?q=מצלמות', '/answers?in=text&q=פוליגמיה', '/before?b=ministry-of-health', '/local', '/local?l=districts', '/index', '/lab?t=trends', '/insights', '/research?t=place', '/measure', '/deep', '/films', '/data', '/method', '/about', '/library', ...(process.env.OFFICE === '1' ? ['/library?t=find&q=אגרות', '/library?t=docs', '/library?f=excel/2025.xlsx'] : [])];
test.describe('opened as a file, without a server', () => {
  test.skip(!app, 'FILE_APP is not set');
  test.use({ baseURL: undefined });
  for (const path of SCREENS) test(path, async ({ page }) => {
    const bad: string[] = [];
    page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
    page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:') && !r.url().startsWith('blob:')) bad.push(`outside request: ${r.url()}`); });
    page.on('requestfailed', (r) => { if (!(process.env.OFFICE !== '1' && r.url().includes('/library/'))) bad.push(`failed: ${r.url()}`); });
    await page.goto(`${pathToFileURL(`${app}/index.html`).href}#${path}`);
    await expect(page.locator('main h1')).toBeVisible(); await expect(page.locator('.load')).toHaveCount(0, { timeout: 20_000 }); await page.waitForTimeout(500);
    expect(await page.locator('main').innerText()).not.toMatch(/undefined|NaN|\[object|הקובץ לא נטען/);
    expect(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'error').length; }), 'a font did not load').toBe(0);
    if (path === '/films') expect(await page.evaluate(async () => { const t = document.querySelector('video')!.textTracks[0]; t.mode = 'showing'; for (let i = 0; i < 30 && !t.cues?.length; i++) await new Promise((r) => setTimeout(r, 100)); return t.cues?.length ?? 0; }), 'captions').toBeGreaterThan(5);
    if (path === '/library' && process.env.OFFICE !== '1') { bad.length = 0; await expect(page.locator('main')).toContainText('לא הועתקה'); }
    expect(bad.filter((b) => !(process.env.OFFICE !== '1' && b.includes('ERR_FILE_NOT_FOUND')))).toEqual([]);
  });
});
