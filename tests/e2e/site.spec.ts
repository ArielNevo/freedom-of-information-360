import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const SCREENS = ['/', '/authorities', '/authority/israel-police', '/authority/tel-aviv-yafo', '/compare?ids=ministry-of-health,ministry-of-education,haifa', '/explore', '/explore?r=cluster&c=outcome', '/times', '/refusals', '/complaints', '/complaints?v=viol', '/court', '/court?v=library&q=פרטיות', '/answers', '/answers?q=מצלמות', '/answers?in=text', '/answers?in=text&q=פוליגמיה', '/before', '/before?b=ministry-of-health&q=' + encodeURIComponent('זמני המתנה'), '/before?b=haifa', '/before?b=educational-television', '/local', '/local?m=report', '/index', '/lab', '/lab?t=changes', '/lab?t=trends', '/lab?t=corr', '/lab?t=pareto', '/lab?t=clusters', '/lab?t=season', '/lab?t=words', '/local?l=districts', `/local?d=${encodeURIComponent('אזור יהודה והשומרון')}`, '/insights', '/research', '/research?t=change&s=gov', '/research?t=change&m=t30', '/research?t=duel', '/research?t=place', '/research?t=load', '/research?t=money', '/research?t=topics', '/research?t=report', '/research?t=file', '/data', '/method', '/about', '/nothing-here', '/measure', '/measure?t=metric&m=t120p&s=local', '/measure?t=metric&m=requests', '/measure?t=balance&p=3', '/measure?t=body&id=haifa', '/measure?t=claims', '/deep', '/deep?x=ministry-of-education', '/deep?s=local&m=refused&a=2021', '/films', '/films?v=deep', ...(process.env.OFFICE === '1' ? ['/library', '/library?t=find&q=אגרות', '/library?t=layers', '/library?t=docs', '/library?t=docs&d=METRIC_CATALOG.md', '/library?f=excel/2025.xlsx', '/library?f=annual-reports/2025.pdf&q=אגרה', '/library?f=naturalearth/ne_10m_admin_0_map_units.zip'] : [])];
const open = async (page: Page, path: string) => { await page.goto(`./#${path}`); await expect(page.locator('main h1')).toBeVisible(); await page.waitForLoadState('networkidle'); await expect(page.locator('.load')).toHaveCount(0, { timeout: 20_000 }); };
function watch(page: Page) { const bad: string[] = []; page.on('pageerror', (e) => bad.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); }); page.on('request', (r) => { const u = new URL(r.url()); if (!['localhost', '', new URL(process.env.BASE_URL ?? 'http://localhost/').hostname].includes(u.hostname)) bad.push(`outside request: ${r.url()}`); }); return bad; }

for (const [name, width, height, scheme] of [['desktop', 1280, 900, 'light'], ['phone', 375, 812, 'light'], ['narrow dark', 320, 700, 'dark']] as const) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, colorScheme: scheme });
    for (const path of SCREENS) test(path, async ({ page }) => {
      const bad = watch(page);
      await open(page, path);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll').toBeLessThanOrEqual(0);
      expect(await page.evaluate(() => document.documentElement.scrollHeight - Math.ceil(document.querySelector('footer.site')!.getBoundingClientRect().bottom + scrollY)), 'empty space after the footer').toBeLessThan(40);
      const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.slice(0, 4).map((n) => n.target.join(' ')).join(' | ')} ${v.nodes[0].failureSummary?.slice(0, 260)}`)).toEqual([]);
      expect(bad).toEqual([]);
      expect(await page.locator('main').innerText()).not.toMatch(/undefined|NaN|\[object|Infinity/);
    });
  });
}

test('finding an authority from the keyboard', async ({ page }) => {
  await open(page, '/');
  await page.getByRole('combobox').first().fill('משטרה'); await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/authority\/israel-police/); await expect(page.locator('main h1')).toHaveText('משטרת ישראל'); await expect(page.locator('main')).toContainText('1,525');
});
test('a view of the explorer can be shared and opened again', async ({ page, context }) => {
  await open(page, '/explore');
  await page.getByRole('combobox', { name: 'שורות' }).selectOption('district'); await page.getByRole('combobox', { name: 'עמודות' }).selectOption('year');
  await expect(page).toHaveURL(/district/); await expect(page.locator('main table').first()).toContainText('2018'); // the table follows the address a moment later
  const url = page.url(), text = await page.locator('main table').first().innerText();
  const p2 = await context.newPage(); await p2.goto(url); await expect(p2.locator('main table').first()).toContainText('2018'); expect(await p2.locator('main table').first().innerText()).toBe(text);
});
test('a filter in the search changes the list to the number it promised', async ({ page }) => {
  await open(page, '/complaints'); await open(page, '/court?q=מצלמות');
  const b = page.locator('.facet button').filter({ hasText: 'דחיית הבקשה' }).first(), n = await b.locator('span').last().innerText(); await b.click();
  await expect(page.getByRole('status').filter({ hasText: 'רשומות' }).locator('b')).toHaveText(n); await expect(page.locator('.hit')).toHaveCount(+n);
  await page.goBack(); await expect(page).toHaveURL(/complaints/); await expect(page.locator('main h1')).toBeVisible();
});
test('the search inside the answers quotes a sentence and links to its page at gov.il', async ({ page }) => {
  await open(page, '/answers'); await page.getByRole('button', { name: 'משרד המשפטים: בתוך התשובות' }).click(); await expect(page).toHaveURL(/in=text/);
  const box = page.getByLabel('חיפוש בתוך התשובות של משרד המשפטים'); await box.fill('תלונות נגד שוטרים'); await box.press('Enter');
  const q = page.locator('.quote'); await expect(q.first()).toBeVisible({ timeout: 20_000 }); await expect(q.first().locator('mark').first()).toBeVisible();
  const links = await q.locator('a').evaluateAll((a) => a.map((x) => (x as HTMLAnchorElement).href)); expect(links.length).toBeGreaterThan(5);
  for (const h of links) expect(h).toMatch(/^https:\/\/www\.gov\.il\/BlobFolder\/.+\.pdf(#page=\d+)?$/i);
  // a filter gives the number it promised, and the shared address opens the same list
  const b = page.locator('.facet button').filter({ hasText: '8(3)' }).first(), n = await b.locator('span').last().innerText(); await b.click();
  const count = (p: typeof page) => p.getByRole('status').filter({ hasText: 'תשובות' }).locator('b'); await expect(count(page)).toHaveText(n);
  await page.reload(); await expect(count(page)).toHaveText(n, { timeout: 20_000 });
});
test('the index changes when a weight changes, and comes back', async ({ page }) => {
  await open(page, '/index'); const first = () => page.locator('main tbody tr').first().innerText(), a = await first();
  await page.getByLabel('מהירות מענה').fill('0'); await expect(page).toHaveURL(/w=30-0-20-15-10/); await page.getByRole('button', { name: 'חזרה למשקלים' }).click(); await expect.poll(first).toBe(a);
});
test('every chart has a table with the same data', async ({ page }) => {
  await open(page, '/times'); const c = page.locator('figure.chart').first(); await c.getByRole('button', { name: 'טבלה' }).click(); await expect(c.locator('table')).toContainText('2025'); await c.getByRole('button', { name: 'תרשים' }).click(); await expect(c.locator('svg')).toBeVisible();
});
test('downloads are real files', async ({ page }) => {
  await open(page, '/authorities');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'הורדת Excel' }).click()]); expect(d.suggestedFilename()).toMatch(/\.xlsx$/);
  for (const f of ['authority_year.csv', 'authority_year.parquet', 'petitions.csv']) { const r = await page.request.get(`./downloads/${f}`); expect(r.ok()).toBe(true); expect((await r.body()).length).toBeGreaterThan(10_000); }
});
test('the choice of dark mode is kept', async ({ page }) => {
  await open(page, '/'); const t = () => page.evaluate(() => document.documentElement.dataset.theme), a = await t();
  await page.locator('header button[aria-label*="תצוגה"]').first().click(); const b = await t(); expect(b).not.toBe(a); await page.reload(); expect(await t()).toBe(b);
});
test('the accessibility statement opens', async ({ page }) => { const r = await page.goto('./accessibility.html'); expect(r!.ok()).toBe(true); await expect(page.locator('h1')).toHaveText('הצהרת נגישות'); });

test('the filter of the research area stays when the tool changes', async ({ page }) => {
  await open(page, '/research?s=local'); await page.getByRole('combobox', { name: 'מחוז', exact: true }).selectOption('הצפון'); await page.getByRole('button', { name: 'מי לא דיווח', exact: true }).click();
  await expect(page).toHaveURL(/t=report/); await expect(page.getByRole('combobox', { name: 'מחוז', exact: true })).toHaveValue('הצפון'); await expect(page.locator('main tbody tr').first()).toContainText('הצפון');
});
test('a research file has the chosen fields and a codebook', async ({ page }) => {
  await open(page, '/research?t=file&s=gov'); const box = page.getByLabel('מספר העובדים'); await box.click(); await expect(box).toBeChecked(); await expect(page.locator('main table thead')).toContainText('מספר העובדים');
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'הורדת Excel עם מילון' }).click()]); expect(d.suggestedFilename()).toBe('foi-research.xlsx');
});
test('a cell of the district table lists its authorities', async ({ page }) => {
  await open(page, '/research?t=place'); await page.getByRole('button', { name: /^אזור יהודה והשומרון, סך הכול/ }).click(); await expect(page.getByRole('heading', { name: /אזור יהודה והשומרון, סך הכול: 24 רשויות/ })).toBeVisible(); await expect(page.getByRole('link', { name: 'אריאל', exact: true })).toBeVisible();
});
test('every finding leads to a screen that opens', async ({ page }) => {
  await open(page, '/insights'); const to = [...new Set(await page.locator('.insight .row a').evaluateAll((a) => a.map((x) => x.getAttribute('href')!)))]; expect(to.length).toBeGreaterThan(15);
  for (const h of to) { await open(page, h.replace(/^#/, '')); await expect(page.locator('main h1')).not.toHaveText(/לא נמצא|השתבש/); }
});

test('a target on the measurement screen is counted in requests and stays in the link', async ({ page }) => {
  await open(page, '/measure?t=metric&m=t30'); await page.getByLabel('יעד באחוזים').fill('80'); await expect(page).toHaveURL(/tg=80/); await expect(page.getByRole('status')).toContainText('1,142'); await page.getByLabel('יעד באחוזים').fill('60'); await expect(page.getByRole('status')).toContainText('כבר עמדו ביעד');
});
test('taking an authority out of the average changes the national number', async ({ page }) => {
  await open(page, '/deep'); await expect(page.locator('main .kpis')).toContainText('62.6%'); await page.getByRole('button', { name: /להוציא את מי שהזיז הכי הרבה: משרד החינוך/ }).click(); await expect(page).toHaveURL(/x=ministry-of-education/); await expect(page.locator('main .kpis')).toContainText('66.2%');
  await page.getByRole('button', { name: 'להחזיר את כולן' }).click(); await expect(page.locator('main .kpis')).toContainText('עדיין לא הוצאה רשות');
});
test('every film is a real video with captions and a transcript', async ({ page }) => {
  await open(page, '/films'); await expect(page.locator('video')).toHaveJSProperty('autoplay', false);
  for (const v of ['guide', 'understand', 'deep', 'question', 'person']) {
    await open(page, `/films?v=${v}`); const src = (await page.locator('video source').getAttribute('src'))!, cap = (await page.locator('video track').getAttribute('src'))!;
    const part = await page.request.get(src, { headers: { Range: 'bytes=0-99' } }); expect([200, 206]).toContain(part.status()); expect(part.headers()['content-type']).toContain('video/mp4'); expect((await part.body()).subarray(4, 8).toString()).toBe('ftyp');
    expect((await (await page.request.get(cap)).text()).match(/-->/g)!.length).toBeGreaterThan(6); if (v === 'guide') await page.getByText('התמליל המלא').click(); /* it stays open for the next film */ await expect(page.locator('.film .prose p').first()).toBeVisible();
  }
});
test('the public edition has no library, and the office edition opens its files', async ({ page }) => {
  if (!process.env.OFFICE) { await page.goto('./#/library'); await expect(page.locator('main h1')).not.toHaveText('ספריית המסמכים'); expect(await (await page.request.get('/library/library.json')).text()).not.toContain('"layers"'); return; }
  if (process.env.OFFICE === 'empty') { await open(page, '/library'); await expect(page.locator('main h1')).toHaveText('ספריית המסמכים'); return; } // the check in the cloud has no source files
  await open(page, '/data'); await page.getByRole('link', { name: /נתוני חופש המידע|דוח שנתי/ }).first().click(); await expect(page).toHaveURL(/library\?f=/); const a = page.locator('main a.btn').first(); const r = await page.request.get(new URL((await a.getAttribute('href'))!, page.url().split('#')[0]).href); expect(r.ok()).toBe(true); expect((await r.body()).length).toBeGreaterThan(10_000);
});
