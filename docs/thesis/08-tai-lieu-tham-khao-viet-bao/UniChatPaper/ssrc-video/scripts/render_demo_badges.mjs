import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire('d:/codex-workspace/unichat/frontend/package.json');
const { chromium } = require('playwright');

const SCRIPT_DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const WORK_DIR = path.resolve(SCRIPT_DIR, '..', 'work');

const BADGES = [
  { id: 'badge_demo01', tag: 'LIVE DEMO 1.1', text: 'Không gian môn học & Kho giáo trình PDF — unichat.id.vn' },
  { id: 'badge_demo02', tag: 'LIVE DEMO 1.2', text: 'Chế độ Chỉ tài liệu (STRICT) — Chặn ngoài phạm vi' },
  { id: 'badge_demo03', tag: 'LIVE DEMO 2.1', text: 'Hỏi đáp EXPANDED · Đối chiếu slide PDF gốc & Trích đoạn' },
  { id: 'badge_demo04', tag: 'LIVE DEMO 2.2', text: 'Bảng tin học thuật & Nhắn tin nhóm WorkChat (STOMP)' },
  { id: 'badge_demo05', tag: 'LIVE DEMO 3',   text: 'Cổng quản trị AI Studio, Thống kê & Nhật ký kiểm toán' },
];

async function main() {
  fs.mkdirSync(WORK_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1200, height: 120 }, deviceScaleFactor: 1 });
  const page = await context.newPage();

  const outputs = [];
  for (const b of BADGES) {
    await page.setContent(`
      <!doctype html>
      <html lang="vi">
      <head>
        <meta charset="UTF-8" />
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { background: transparent; display: inline-block; padding: 4px; }
          .pill {
            display: inline-flex;
            align-items: center;
            gap: 12px;
            background: rgba(14, 27, 51, 0.92);
            border: 1.5px solid rgba(34, 211, 238, 0.55);
            border-radius: 999px;
            padding: 9px 22px 9px 16px;
            font-family: "Segoe UI", Arial, sans-serif;
            white-space: nowrap;
            box-shadow: 0 4px 14px rgba(14, 27, 51, 0.25);
          }
          .dot {
            width: 10px;
            height: 10px;
            border-radius: 50%;
            background: #22D3EE;
            flex-shrink: 0;
          }
          .tag {
            font-size: 16px;
            font-weight: 800;
            letter-spacing: 0.08em;
            color: #67E8F9;
          }
          .sep {
            width: 1.5px;
            height: 16px;
            background: rgba(255, 255, 255, 0.25);
          }
          .txt {
            font-size: 19px;
            font-weight: 600;
            color: #F8FAFC;
          }
        </style>
      </head>
      <body>
        <div class="pill" id="badge">
          <span class="dot"></span>
          <span class="tag">${b.tag}</span>
          <span class="sep"></span>
          <span class="txt">${b.text}</span>
        </div>
      </body>
      </html>
    `);
    await page.evaluate(() => document.fonts.ready);
    const outPath = path.join(WORK_DIR, `${b.id}.png`);
    await page.locator('#badge').screenshot({ path: outPath, omitBackground: true });
    outputs.push(outPath);
  }

  await browser.close();
  console.log(JSON.stringify({ renderedBadges: outputs.map((p) => path.basename(p)) }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

