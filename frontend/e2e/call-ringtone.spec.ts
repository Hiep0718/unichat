import { expect, test } from '@playwright/test';

import { WORKSPACE, installPageHeaderScenario } from './fixtures/page-headers';

import type { Page, WebSocketRoute } from '@playwright/test';

const CALL = {
  callId: 'call-1', conversationId: 'c0', peerId: 'u1', peerName: 'Trần Đức', incoming: true,
  media: 'AUDIO', status: 'RINGING', endReason: null,
};

interface Listening { __contexts: AudioContext[]; __meters: AnalyserNode[] }

/** Puts a meter beside the loudspeaker, so a test can tell sound from silence. */
async function listen(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const heard = window as unknown as Listening;
    heard.__contexts = [];
    heard.__meters = [];
    const connect = AudioBufferSourceNode.prototype.connect;
    AudioBufferSourceNode.prototype.connect = function patched(this: AudioBufferSourceNode, ...to: unknown[]) {
      const meter = this.context.createAnalyser();
      meter.fftSize = 32768;
      heard.__contexts.push(this.context as AudioContext);
      heard.__meters.push(meter);
      connect.call(this, meter);
      return connect.apply(this, to as Parameters<typeof connect>);
    } as typeof connect;
  });
}

const loudness = (page: Page): Promise<number> => page.evaluate(() => {
  const heard = window as unknown as Listening;
  const [meter, context] = [heard.__meters.at(-1), heard.__contexts.at(-1)];
  if (!meter || context?.state !== 'running') return 0;
  const wave = new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(wave);
  return Math.max(...wave.map(Math.abs));
});

/** Signs in to a broker that speaks just enough STOMP to deliver a call. */
async function openWithBroker(page: Page): Promise<(event: Partial<typeof CALL> | object) => void> {
  let socket: WebSocketRoute | undefined;
  let subscription = '';
  await listen(page);
  await installPageHeaderScenario(page);
  await page.routeWebSocket(/\/ws\/work-chat/, (opened) => {
    socket = opened;
    opened.onMessage((message) => {
      const frame = String(message);
      if (/^(CONNECT|STOMP)\n/.test(frame)) opened.send('CONNECTED\nversion:1.2\nheart-beat:0,0\n\n\0');
      if (frame.startsWith('SUBSCRIBE') && /destination:\/user\/queue\/calls\n/.test(frame)) {
        subscription = /\nid:([^\n]+)/.exec(frame)?.[1] ?? '';
      }
    });
  });
  await page.goto(`/workspaces/${WORKSPACE}/discussions`);
  await expect(page.getByText('Câu hỏi số 1', { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect.poll(() => subscription).not.toBe('');
  return (event) => socket?.send(
    `MESSAGE\nsubscription:${subscription}\nmessage-id:${Math.random()}\ndestination:/user/queue/calls\n\n${JSON.stringify({ ...CALL, ...event })}\0`);
}

test('should be heard when somebody calls, until the call is declined', async ({ page }) => {
  const deliver = await openWithBroker(page);
  await page.route('**/calls/call-1/decline', (route) => route.fulfill({ json: {} }));
  await page.mouse.click(700, 30);

  deliver({});

  await expect(page.getByRole('dialog', { name: 'Cuộc gọi' })).toContainText('Trần Đức');
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.05);

  await page.getByRole('button', { name: 'Từ chối' }).click();

  await expect.poll(() => loudness(page)).toBe(0);
});

test('should go quiet when the call is answered in another tab', async ({ page }) => {
  const deliver = await openWithBroker(page);
  await page.mouse.click(700, 30);
  deliver({});
  await expect.poll(() => loudness(page)).toBeGreaterThan(0.05);

  deliver({ status: 'ACTIVE' });

  await expect(page.getByRole('dialog', { name: 'Cuộc gọi' })).toBeHidden();
  expect(await loudness(page)).toBe(0);
});

test('should ring over an open post, which must not block answering', async ({ page }) => {
  const deliver = await openWithBroker(page);
  await page.locator('.feed-card').first().getByRole('button', { name: /bình luận/ }).click();
  await expect(page.getByRole('dialog', { name: /Bài viết của/ })).toBeVisible();

  deliver({});

  await expect.poll(() => loudness(page)).toBeGreaterThan(0.05);
  await page.getByRole('button', { name: 'Từ chối' }).click();
  await expect(page.getByRole('dialog', { name: /Bài viết của/ })).toBeVisible();
});
