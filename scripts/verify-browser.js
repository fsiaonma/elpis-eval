// Optional acceptance test. Requires Playwright and Chrome, not production dependencies.
// Use ONLY an isolated local server: this creates synthetic Agent reports.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { agentSamples } = require('../dist/domain/agent-samples');
const local = 'http://127.0.0.1:18645';
const site = 'http://127.0.0.1:18646/elpis-eval/';

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const width of [1366, 375]) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, isMobile: width === 375, locale: 'en-US' });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/*', route => {
        const url = route.request().url();
        if (url.startsWith(local + '/') || url.startsWith(site)) return route.continue();
        errors.push(url);
        return route.abort();
      });
      const check = async label => {
        const sizes = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth]);
        assert.deepEqual(sizes, [width, width], `${label}: ${sizes}`);
      };
      const button = name => page.getByRole('button', { name, exact: true });
      await page.goto(`${local}/view/dashboard/workbench?proj_key=workspace&key=workbench`);
      const tasks = page.locator('.ag-scenario').first();
      await tasks.waitFor();
      for (let tab = 0; tab < 15 && !(await tasks.evaluate(el => el === document.activeElement)); tab++) {
        await page.keyboard.press('Tab');
      }
      assert.ok(await tasks.evaluate(el => el.matches(':focus-visible')));
      await page.keyboard.press('Enter');
      await page.locator('#at-json').waitFor();
      const template = page.waitForEvent('download');
      await button('Download JSON template').click();
      const download = await template;
      assert.match(download.suggestedFilename(), /\.json$/);
      await page.locator('#at-file').setInputFiles(await download.path());
      await page.locator('#at-name').waitFor();
      await page.getByText('Format is valid.', { exact: false }).waitFor();
      await page.locator('#at-json').fill('{');
      await button('Run preflight').click();
      assert.ok(await button('Run evaluation').isDisabled());
      for (const batch of agentSamples.slice(0, 2)) {
        await page.locator('#at-file').setInputFiles({
          name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(batch)),
        });
        await page.getByText(batch.variant.label, { exact: true }).first().waitFor();
        if (batch === agentSamples[0]) await page.locator('#at-name').fill('Synthetic-' + 'x'.repeat(68));
        await button('Run evaluation').click();
        await page.locator('.ag-run').nth(batch === agentSamples[0] ? 0 : 1).waitFor();
      }
      await page.reload();
      await page.locator('.ag-run').nth(1).waitFor();
      await check('history');
      await button('Compare').click();
      await page.locator('#ac-common').waitFor();
      await check('compare');
      assert.equal(await page.locator('.ag-stat small').filter({ hasText: '2 / 3' }).count(), 2);
      await page.locator('.ag-chip').nth(1).click();
      assert.equal(await page.locator('.ag-case').count(), 1);
      await page.getByText('TOOL_ERROR').first().waitFor();
      await button('Open in Candidate report').first().click();
      await page.locator('details[open] summary').filter({ hasText: 'order-01' }).waitFor();
      await button('中文').click();
      await page.getByText('证据覆盖率', { exact: true }).first().waitFor();
      await check('report');
      await page.locator('.brand-link').click();
      await page.locator('.ag-scenario').last().click();
      await page.locator('.kb-btn-create').first().waitFor();
      await check('local RAG');

      page.on('request', req => {
        if (['fetch', 'xhr'].includes(req.resourceType()) || req.method() !== 'GET') errors.push(req.url());
      });
      await page.goto(site);
      await check('website');
      await page.locator('.bar a[href="demo/"]').click();
      await page.locator('.ag-item').nth(1).waitFor();
      await check('demo');
      await page.locator('.ag-item .ag-btn--main').first().click();
      await page.locator('#ac-common').waitFor();
      await page.reload();
      await page.locator('#ac-common').waitFor();
      await check('demo comparison');
      const demo = `${site}demo/#/view/dashboard/`;
      for (const [route, selector] of [
        ['agent-tasks?projectId=demo-order-support', '.ag-run'],
        ['knowledge-bases?key=knowledgeBases', '.kb-btn--ghost'],
        ['kb-bank?kbId=kb-elpis-docs', 'tbody tr'],
        ['kb-runs?kbId=kb-elpis-docs', '.rn-btn-ghost'],
        ['run-report?kbId=kb-elpis-docs&runId=4e1872ea-e522-4ead-afd9-8eb595c24610', 'text=16 / 20'],
      ]) {
        await page.goto(`${demo}${route}&proj_key=workspace`);
        await page.locator(selector).first().waitFor();
        assert.equal(await page.locator('input[type=file],textarea,.kb-btn-create,.el-switch,.rn-btn-primary').count(), 0);
        await check(route);
      }
      await page.locator('.brand-link').click();
      await page.waitForURL(site);
      assert.deepEqual(errors, []);
      console.log(`${width}px: keyboard, template, files, history, comparison, report, RAG and read-only demo OK`);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
