import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire('d:/codex-workspace/unichat/frontend/package.json');
const { chromium } = require('playwright');

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const SLIDES_DIR = path.resolve(SCRIPT_DIR, '..', 'slides');
const HTML_PATH = path.join(SLIDES_DIR, 'ssrc_slides.html');

async function main() {
  if (!fs.existsSync(HTML_PATH)) {
    throw new Error(`Missing slide deck HTML: ${HTML_PATH}`);
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  const fileUrl = pathToFileURL(HTML_PATH).href;
  await page.goto(fileUrl, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);

  // Check broken images
  const brokenImages = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'));
    return imgs
      .filter((img) => !img.complete || img.naturalWidth === 0)
      .map((img) => img.getAttribute('src'));
  });
  if (brokenImages.length > 0) {
    throw new Error(`Broken images detected in slide HTML: ${JSON.stringify(brokenImages)}`);
  }

  // Check horizontal/vertical overflow on every slide
  const overflowIssues = await page.evaluate(() => {
    const issues = [];
    for (const el of document.querySelectorAll('.slide')) {
      const id = el.getAttribute('data-id');
      if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2) {
        issues.push({ id, sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight });
      }
    }
    return issues;
  });

  const slideCount = await page.locator('.slide').count();
  const outputs = [];
  for (let i = 0; i < slideCount; i++) {
    const loc = page.locator('.slide').nth(i);
    const slideId = await loc.getAttribute('data-id');
    await loc.scrollIntoViewIfNeeded();
    const outPath = path.join(SLIDES_DIR, `${slideId}.png`);
    await loc.screenshot({ path: outPath, type: 'png' });
    outputs.push(outPath);
  }

  await browser.close();

  console.log(JSON.stringify({
    renderedCount: outputs.length,
    overflowIssues,
    outputs: outputs.map((p) => path.basename(p)),
  }, null, 2));

  if (overflowIssues.length > 0) {
    process.exitCode = 2;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

