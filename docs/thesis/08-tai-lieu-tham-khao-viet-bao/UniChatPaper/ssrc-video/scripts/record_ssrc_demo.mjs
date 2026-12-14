import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('d:/codex-workspace/unichat/frontend/package.json');
const { chromium } = require('playwright');

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const BASE_DIR = path.resolve(SCRIPT_DIR, '..');
const RAW_DIR = path.join(BASE_DIR, 'demo-clips', 'raw');
const CLIPS_DIR = path.join(BASE_DIR, 'demo-clips');
const STORAGE_PATH = path.join(BASE_DIR, 'work', 'storage_state.json');
const REPORT_PATH = path.join(CLIPS_DIR, 'recording_report.json');
const CREDENTIALS_TS = 'd:/codex-workspace/unichat/automation-tests/specs/test-credentials.ts';

const BASE_URL = process.env.BASE_URL || 'https://unichat.id.vn';

function parseOnlyArg() {
  const idx = process.argv.indexOf('--only');
  if (idx !== -1 && process.argv[idx + 1]) {
    return new Set(process.argv[idx + 1].split(',').map((s) => s.trim()).filter(Boolean));
  }
  return null;
}

function loadCredentials() {
  let email = process.env.TEST_USER_EMAIL || '';
  let password = process.env.TEST_USER_PASSWORD || '';
  if ((!email || !password) && fs.existsSync(CREDENTIALS_TS)) {
    const src = fs.readFileSync(CREDENTIALS_TS, 'utf8');
    const em = src.match(/email:\s*process\.env\.TEST_USER_EMAIL\s*\|\|\s*'([^']+)'/);
    const pw = src.match(/password:\s*process\.env\.TEST_USER_PASSWORD\s*\|\|\s*'([^']+)'/);
    if (!email && em) email = em[1];
    if (!password && pw) password = pw[1];
  }
  if (!email || !password) {
    throw new Error('Missing demo login credentials (TEST_USER_EMAIL / TEST_USER_PASSWORD).');
  }
  return { email, password };
}

const CURSOR_SCRIPT = () => {
  if (window.__ssrcCursorInstalled) return;
  window.__ssrcCursorInstalled = true;
  const style = document.createElement('style');
  style.textContent = `
    #ssrc-cursor {
      position: fixed;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: rgba(14, 116, 144, 0.25);
      border: 2.5px solid #0284c7;
      box-shadow: 0 0 0 2px rgba(255,255,255,0.85);
      pointer-events: none;
      z-index: 2147483647;
      transform: translate(-50%, -50%);
      transition: transform 0.08s ease;
    }
    .ssrc-ripple {
      position: fixed;
      width: 16px;
      height: 16px;
      border-radius: 50%;
      border: 3px solid #0284c7;
      pointer-events: none;
      z-index: 2147483646;
      transform: translate(-50%, -50%) scale(1);
      opacity: 0.9;
      animation: ssrcPop 0.48s ease-out forwards;
    }
    @keyframes ssrcPop {
      to { transform: translate(-50%, -50%) scale(2.8); opacity: 0; }
    }
  `;
  const attach = () => {
    if (!document.head || !document.body) return;
    document.head.appendChild(style);
    const dot = document.createElement('div');
    dot.id = 'ssrc-cursor';
    dot.style.left = '-100px';
    dot.style.top = '-100px';
    document.body.appendChild(dot);
    document.addEventListener('mousemove', (e) => {
      dot.style.left = `${e.clientX}px`;
      dot.style.top = `${e.clientY}px`;
    }, { passive: true });
    document.addEventListener('mousedown', (e) => {
      const r = document.createElement('div');
      r.className = 'ssrc-ripple';
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      document.body.appendChild(r);
      setTimeout(() => r.remove(), 500);
    }, { passive: true });
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attach);
  } else {
    attach();
  }
};

async function createRecordedContext(browser, useStorageState = true) {
  const opts = {
    baseURL: BASE_URL,
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    locale: 'vi-VN',
    recordVideo: { dir: RAW_DIR, size: { width: 1920, height: 1080 } },
  };
  if (useStorageState && fs.existsSync(STORAGE_PATH)) {
    opts.storageState = STORAGE_PATH;
  }
  const context = await browser.newContext(opts);
  await context.addInitScript(CURSOR_SCRIPT);
  const page = await context.newPage();
  return { context, page };
}

async function finalizeVideo(context, page, targetName, saveState = true) {
  if (saveState) {
    await context.storageState({ path: STORAGE_PATH }).catch(() => {});
  }
  const video = page.video();
  await context.close();
  if (!video) throw new Error(`No video recorded for ${targetName}`);
  const recordedPath = await video.path();
  const destPath = path.join(RAW_DIR, targetName);
  if (fs.existsSync(destPath)) fs.unlinkSync(destPath);
  fs.renameSync(recordedPath, destPath);
  return destPath;
}

async function smoothClick(page, locator, pauseBefore = 350, pauseAfter = 600) {
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 14 });
  }
  await page.waitForTimeout(pauseBefore);
  await locator.click();
  await page.waitForTimeout(pauseAfter);
}

async function performLogin(page, creds) {
  await page.locator('input[type="email"], input[name="email"]').fill(creds.email);
  await page.waitForTimeout(300);
  await page.locator('input[type="password"], input[name="password"]').fill(creds.password);
  await page.waitForTimeout(400);
  await smoothClick(page, page.locator('button[type="submit"]'), 200, 400);
  await page.waitForURL((u) => !u.pathname.includes('/login'), { timeout: 25000 });
}

async function ensureChatReady(page, workspaceId, creds) {
  await page.goto(`/workspaces/${workspaceId}/chat`, { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForTimeout(1800);
  if (page.url().includes('/login')) {
    await performLogin(page, creds);
    await page.goto(`/workspaces/${workspaceId}/chat`, { waitUntil: 'domcontentloaded', timeout: 25000 });
  }
  await page.locator('.chat-composer__field').waitFor({ state: 'visible', timeout: 25000 });
}

async function waitForStreamingComplete(page, timeoutMs = 105000) {
  const assistantMsg = page.locator('.chat-msg--assistant').last();
  await assistantMsg.waitFor({ state: 'visible', timeout: timeoutMs });
  // Require 1500ms stability after send button returns so retry transitions don't fool us
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const isStopped = await page.evaluate(() => {
      const sendBtn = document.querySelector('.chat-composer__send[type="submit"]');
      const stopBtn = document.querySelector('.chat-composer__send--stop');
      return Boolean(sendBtn) && !stopBtn;
    });
    if (isStopped) {
      await page.waitForTimeout(1600);
      const stillStopped = await page.evaluate(() => !document.querySelector('.chat-composer__send--stop'));
      if (stillStopped) return;
    }
    await page.waitForTimeout(500);
  }
  throw new Error('Timed out waiting for streaming completion');
}

async function resolveOopWorkspaceId(page, creds) {
  await page.goto('/workspaces', { waitUntil: 'domcontentloaded', timeout: 25000 });
  await page.waitForTimeout(1500);
  if (page.url().includes('/login')) {
    await performLogin(page, creds);
    await page.waitForURL(/\/workspaces/, { timeout: 25000 }).catch(() => page.goto('/workspaces'));
  }
  const oopCard = page.locator('.workspace-card', { hasText: /Lập trình hướng đối tượng/i }).first();
  await oopCard.waitFor({ state: 'visible', timeout: 20000 });
  await oopCard.click();
  await page.waitForURL(/\/workspaces\/([^/]+)/, { timeout: 15000 });
  const m = page.url().match(/\/workspaces\/([^/?#]+)/);
  return m ? m[1] : '';
}

async function main() {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(STORAGE_PATH), { recursive: true });

  const only = parseOnlyArg();
  const shouldRun = (id) => !only || only.has(id);

  const creds = loadCredentials();
  const report = fs.existsSync(REPORT_PATH)
    ? JSON.parse(fs.readFileSync(REPORT_PATH, 'utf8'))
    : { baseUrl: BASE_URL, recordedAt: new Date().toISOString(), clips: {} };
  report.baseUrl = BASE_URL;
  report.recordedAt = new Date().toISOString();

  // Use installed Chrome channel so Chrome's built-in PDFium viewer renders PDF iframes
  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  let oopWorkspaceId = report.clips?.demo01?.oopWorkspaceId || '';

  // CLIP 1: Landing -> Login -> Workspaces -> OOP -> Documents -> Real PDF Preview
  if (shouldRun('demo01')) {
    const { context, page } = await createRecordedContext(browser, false);
    try {
      await page.goto('/', { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForTimeout(1500);
      await page.mouse.wheel(0, 420);
      await page.waitForTimeout(1000);
      await page.mouse.wheel(0, -420);
      await page.waitForTimeout(600);

      await page.goto('/login', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(700);
      await performLogin(page, creds);

      await page.waitForURL(/\/workspaces/, { timeout: 25000 }).catch(() => page.goto('/workspaces'));
      const oopCard = page.locator('.workspace-card', { hasText: /Lập trình hướng đối tượng/i }).first();
      await oopCard.waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1400);

      await context.storageState({ path: STORAGE_PATH });
      await smoothClick(page, oopCard, 400, 1200);

      await page.waitForURL(/\/workspaces\/([^/]+)/, { timeout: 15000 });
      const m = page.url().match(/\/workspaces\/([^/?#]+)/);
      if (m) oopWorkspaceId = m[1];
      await page.waitForTimeout(1200);

      const docsTab = page.locator('a[href*="/documents"], [role="tab"]:has-text("Tệp"), button:has-text("Tệp")').first();
      await smoothClick(page, docsTab, 350, 1400);
      await page.locator('.doc-row__name-btn, .doc-row').first().waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1400);

      const firstPdf = page.locator('.doc-row__name-btn').filter({ hasText: /\.pdf/i }).first();
      if ((await firstPdf.count()) > 0) {
        await smoothClick(page, firstPdf, 400, 1200);
        await page.locator('.doc-preview-modal__body').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
        await page.locator('.doc-preview-modal__body').getByText(/Đang mở tài liệu/i).waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
        await page.locator('.document-preview__frame').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(3200);
        const closeBtn = page.locator('.doc-preview-modal__close, button[aria-label*="Đóng"]').first();
        if (await closeBtn.isVisible().catch(() => false)) {
          await smoothClick(page, closeBtn, 300, 800);
        }
      }

      const rawPath = await finalizeVideo(context, page, 'demo01_landing_workspaces_docs.webm', true);
      report.clips.demo01 = { status: 'OK', rawPath, oopWorkspaceId };
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo01 = { status: 'ERROR', error: String(err) };
      throw err;
    }
  }

  if (!oopWorkspaceId) {
    const tmp = await createRecordedContext(browser, true);
    oopWorkspaceId = await resolveOopWorkspaceId(tmp.page, creds);
    await tmp.context.storageState({ path: STORAGE_PATH }).catch(() => {});
    await tmp.context.close();
  }

  // CLIP 2: STRICT Mode OOS Refusal
  if (shouldRun('demo02')) {
    const { context, page } = await createRecordedContext(browser, true);
    try {
      await ensureChatReady(page, oopWorkspaceId, creds);
      await page.waitForTimeout(1200);

      const strictRadio = page.getByRole('radiogroup', { name: 'Phạm vi tri thức' }).getByRole('radio', { name: /Chỉ tài liệu/ });
      if (await strictRadio.isVisible().catch(() => false)) {
        if ((await strictRadio.getAttribute('aria-checked')) !== 'true') {
          await smoothClick(page, strictRadio, 300, 500);
        }
      }

      const field = page.locator('.chat-composer__field');
      await smoothClick(page, field, 250, 300);
      await field.pressSequentially('Thời tiết TP.HCM hôm nay thế nào và có mưa không?', { delay: 30 });
      await page.waitForTimeout(700);
      await smoothClick(page, page.locator('.chat-composer__send[type="submit"]'), 250, 400);

      await waitForStreamingComplete(page, 45000);
      await page.locator('.chat-msg--assistant').last().scrollIntoViewIfNeeded();
      await page.waitForTimeout(3200);

      const hasRefusalCard = await page.locator('.refusal-card').last().isVisible().catch(() => false);
      const rawPath = await finalizeVideo(context, page, 'demo02_oos_refusal.webm', true);
      report.clips.demo02 = { status: 'OK', rawPath, hasRefusalCard };
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo02 = { status: 'ERROR', error: String(err) };
      throw err;
    }
  }

  // CLIP 3: EXPANDED Mode Encapsulation Q&A + Citation Drawer PDF + Excerpt Tab
  if (shouldRun('demo03')) {
    const { context, page } = await createRecordedContext(browser, true);
    try {
      await ensureChatReady(page, oopWorkspaceId, creds);
      await page.waitForTimeout(1000);

      const expandedRadio = page.getByRole('radiogroup', { name: 'Phạm vi tri thức' }).getByRole('radio', { name: /Mở rộng/ });
      if (await expandedRadio.isVisible().catch(() => false)) {
        if ((await expandedRadio.getAttribute('aria-checked')) !== 'true') {
          await smoothClick(page, expandedRadio, 300, 500);
        }
      }

      const field = page.locator('.chat-composer__field');
      await smoothClick(page, field, 250, 300);
      await field.pressSequentially('Tính đóng gói (Encapsulation) trong lập trình hướng đối tượng là gì? Cho ví dụ ngắn bằng Java.', { delay: 22 });
      await page.waitForTimeout(600);
      await smoothClick(page, page.locator('.chat-composer__send[type="submit"]'), 250, 400);

      let liveOk = false;
      try {
        await waitForStreamingComplete(page, 95000);
        const citCount = await page.locator('.chat-msg--assistant').last().locator('.chat-citation-badge, .citation-pill-btn').count();
        liveOk = citCount > 0;
      } catch {
        liveOk = false;
      }

      let usedHistoryFallback = false;
      if (!liveOk) {
        // Click cancel if still streaming so UI isn't blocked
        const stopBtn = page.locator('.chat-composer__send--stop');
        if (await stopBtn.isVisible().catch(() => false)) {
          await stopBtn.click().catch(() => {});
          await page.waitForTimeout(500);
        }

        const histBtn = page.locator('.chat-history-bubble, button[aria-label*="Lịch sử"]').first();
        if (await histBtn.isVisible().catch(() => false)) {
          await smoothClick(page, histBtn, 250, 600);
          await page.locator('.chat-history-modal').waitFor({ state: 'visible', timeout: 10000 });
          await page.locator('.chat-history-row__select').first().waitFor({ state: 'visible', timeout: 15000 });

          // Search for a prior completed OOP conversation (skip active unfinished row)
          const searchInput = page.locator('.chat-history-modal__search-input');
          for (const term of ['kế thừa', 'đa hình', 'đóng gói', 'trừu tượng', 'class']) {
            await searchInput.fill(term);
            await page.waitForTimeout(850);
            const candidate = page.locator('.chat-history-row:not(.chat-history-row--active) .chat-history-row__select').first();
            if ((await candidate.count()) > 0 && await candidate.isVisible()) {
              await smoothClick(page, candidate, 250, 1600);
              await page.locator('.chat-msg--assistant').last().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
              await page.waitForTimeout(1000);
              const cits = await page.locator('.chat-citation-badge, .citation-pill-btn').count();
              if (cits > 0) {
                usedHistoryFallback = true;
                break;
              }
              // Re-open history to try next keyword if this one had no citations
              if (await histBtn.isVisible().catch(() => false)) {
                await histBtn.click();
                await page.locator('.chat-history-modal').waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
              }
            }
          }
        }
      }

      const lastAssistant = page.locator('.chat-msg--assistant').last();
      await lastAssistant.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(1400);

      // Prefer inline citation badge inside last assistant message, else citation panel pill
      let targetCit = lastAssistant.locator('.chat-citation-badge').first();
      if ((await targetCit.count()) === 0) {
        targetCit = lastAssistant.locator('.citation-pill-btn').first();
      }
      if ((await targetCit.count()) === 0) {
        targetCit = page.locator('.chat-citation-badge, .citation-pill-btn').first();
      }

      let openedDrawer = false;
      if ((await targetCit.count()) > 0) {
        await smoothClick(page, targetCit, 450, 1500);
        openedDrawer = await page.locator('.citation-drawer').isVisible().catch(() => false);
        if (openedDrawer) {
          await page.locator('.citation-drawer').getByText(/Đang tải|Đang mở/i).waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
          await page.locator('.citation-drawer__iframe').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(3200);

          const excerptTab = page.locator('.citation-drawer__toggle-tab', { hasText: 'Trích đoạn' }).first();
          if (await excerptTab.isVisible().catch(() => false)) {
            await smoothClick(page, excerptTab, 400, 2600);
          }
          const pdfTab = page.locator('.citation-drawer__toggle-tab', { hasText: 'Xem PDF' }).first();
          if (await pdfTab.isVisible().catch(() => false)) {
            await smoothClick(page, pdfTab, 400, 2600);
          }
        }
      }

      const rawPath = await finalizeVideo(context, page, 'demo03_rag_citation_pdf.webm', true);
      report.clips.demo03 = { status: 'OK', rawPath, liveOk, usedHistoryFallback, openedDrawer };
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo03 = { status: 'ERROR', error: String(err) };
      throw err;
    }
  }

  // CLIP 3B: Open latest Encapsulation conversation from History -> click citation -> verify Citation Drawer PDF + Excerpt tab
  if (shouldRun('demo03b')) {
    const { context, page } = await createRecordedContext(browser, true);
    try {
      await ensureChatReady(page, oopWorkspaceId, creds);
      await page.waitForTimeout(800);

      const histBtn = page.locator('.chat-history-bubble, button[aria-label*="Lịch sử"]').first();
      await histBtn.waitFor({ state: 'visible', timeout: 10000 });
      await histBtn.click();
      await page.locator('.chat-history-modal').waitFor({ state: 'visible', timeout: 10000 });
      await page.locator('.chat-history-row__select').first().waitFor({ state: 'visible', timeout: 15000 });

      const searchInput = page.locator('.chat-history-modal__search-input');
      await searchInput.fill('đóng gói');
      await page.waitForTimeout(900);

      const candidate = page.locator('.chat-history-row__select').first();
      await candidate.waitFor({ state: 'visible', timeout: 15000 });
      await candidate.click();

      await page.locator('.chat-msg--assistant').last().waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1600);

      const lastAssistant = page.locator('.chat-msg--assistant').last();
      const targetCit = lastAssistant.locator('.chat-citation-badge').first().or(lastAssistant.locator('.citation-pill-btn').first());
      await targetCit.first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      await smoothClick(page, targetCit.first(), 400, 600);

      // Explicitly wait for async readCurrentCitation() verification + drawer mount (up to 20s)
      const drawer = page.locator('.citation-drawer');
      await drawer.waitFor({ state: 'visible', timeout: 20000 });
      await drawer.getByText(/Đang tải|Đang mở/i).waitFor({ state: 'hidden', timeout: 20000 }).catch(() => {});
      await page.locator('.citation-drawer__iframe').waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(3600);

      const excerptTab = page.locator('.citation-drawer__toggle-tab', { hasText: 'Trích đoạn' }).first();
      if (await excerptTab.isVisible().catch(() => false)) {
        await smoothClick(page, excerptTab, 400, 2800);
      }
      const pdfTab = page.locator('.citation-drawer__toggle-tab', { hasText: 'Xem PDF' }).first();
      if (await pdfTab.isVisible().catch(() => false)) {
        await smoothClick(page, pdfTab, 400, 2800);
      }

      const rawPath = await finalizeVideo(context, page, 'demo03b_drawer.webm', true);
      report.clips.demo03b = { status: 'OK', rawPath, openedDrawer: true };
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo03b = { status: 'ERROR', error: String(err) };
      throw err;
    }
  }

  // CLIP 4: Community Feed + Post Detail (@UniChat / nested replies) + SPA nav to WorkChat with populated thread
  if (shouldRun('demo04')) {
    const { context, page } = await createRecordedContext(browser, true);
    try {
      await page.goto('/feed', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForTimeout(1600);
      if (page.url().includes('/login')) {
        await performLogin(page, creds);
        await page.goto('/feed', { waitUntil: 'domcontentloaded', timeout: 25000 });
      }
      await page.locator('.feed-card').first().waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(1800);

      // Select a clean solved OOP/AI discussion post, explicitly skipping test posts with error @AI replies
      const preferredPost = page.locator('.feed-card').filter({
        hasText: /Interface và Abstract Class|RAG hay fine-tune/i,
      }).first();
      const fallbackCleanPost = page.locator('.feed-card').filter({
        hasNotText: /Tạo index nhiều quá/i,
      }).first();
      const chosenPost = (await preferredPost.count()) > 0 ? preferredPost : fallbackCleanPost;
      const titleOrBtn = chosenPost.locator('.feed-card__title, h2, h3, button:has-text("Xem")').first();
      await smoothClick(page, titleOrBtn, 400, 2200);
      await page.mouse.wheel(0, 320);
      await page.waitForTimeout(2200);

      // Navigate via left sidebar link so React Router transitions smoothly without reload flash
      const chatNav = page.locator('a[href="/work-chat"], a[href*="/work-chat"]').first();
      if (await chatNav.isVisible().catch(() => false)) {
        await smoothClick(page, chatNav, 350, 1400);
      } else {
        await page.goto('/work-chat', { waitUntil: 'networkidle', timeout: 25000 });
      }
      await page.locator('.conversation-list__row').first().waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(1000);

      // Pick first conversation that has messages (or try top 3)
      const rows = page.locator('.conversation-list__row');
      const rowCount = await rows.count();
      for (let i = 0; i < Math.min(rowCount, 4); i++) {
        const row = rows.nth(i);
        const text = (await row.textContent()) || '';
        if (!text.includes('Chưa có tin nhắn') || i === Math.min(rowCount, 4) - 1) {
          await smoothClick(page, row, 400, 2800);
          break;
        }
      }

      const rawPath = await finalizeVideo(context, page, 'demo04_community_workchat.webm', true);
      report.clips.demo04 = { status: 'OK', rawPath };
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo04 = { status: 'ERROR', error: String(err) };
      throw err;
    }
  }

  // CLIP 5: Admin Portal via SPA tab links (zero reload flashes)
  if (shouldRun('demo05')) {
    const { context, page } = await createRecordedContext(browser, true);
    try {
      await page.goto('/admin/ai-studio', { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.waitForTimeout(2000);
      if (page.url().includes('/login')) {
        await performLogin(page, creds);
        await page.goto('/admin/ai-studio', { waitUntil: 'domcontentloaded', timeout: 20000 });
        await page.waitForTimeout(2000);
      }
      const url = page.url();
      const hasAdminAccess = !url.includes('/forbidden') && !url.includes('/login') && url.includes('/admin');

      if (hasAdminAccess) {
        await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
        await page.waitForTimeout(2600);
        await page.mouse.wheel(0, 280);
        await page.waitForTimeout(2000);

        const metricsLink = page.locator('a[href="/admin/metrics"], a:has-text("Số liệu")').first();
        if (await metricsLink.isVisible().catch(() => false)) {
          await smoothClick(page, metricsLink, 350, 2200);
          await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
          await page.waitForTimeout(2400);
        }

        const auditLink = page.locator('a[href="/admin/audit-logs"], a:has-text("Nhật ký Kiểm toán")').first();
        if (await auditLink.isVisible().catch(() => false)) {
          await smoothClick(page, auditLink, 350, 2200);
          await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
          await page.waitForTimeout(2600);
        }

        const rawPath = await finalizeVideo(context, page, 'demo05_admin_studio.webm', true);
        report.clips.demo05 = { status: 'OK', adminAccess: true, rawPath };
      } else {
        await context.close();
        report.clips.demo05 = {
          status: 'FALLBACK_TO_SLIDE',
          adminAccess: false,
          redirectedUrl: url,
          fallbackSlide: 'slides/slide_fallback_admin.png',
        };
      }
    } catch (err) {
      await context.close().catch(() => {});
      report.clips.demo05 = {
        status: 'FALLBACK_TO_SLIDE',
        adminAccess: false,
        error: String(err),
        fallbackSlide: 'slides/slide_fallback_admin.png',
      };
    }
  }

  await browser.close();
  fs.writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2), 'utf8');
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
