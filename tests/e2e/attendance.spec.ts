import { test, expect, type Page } from '@playwright/test';
async function launch(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '데모 시작', exact: true }).click();
  await expect(page).toHaveURL(/\/attendance\/live\//);
  await expect(page.getByRole('slider', { name: '영상 탐색' })).toBeEnabled();
  return page.url().split('/').at(-1)!;
}
async function seek(page: Page, ms: number) {
  await page.locator('video').evaluate((v: HTMLVideoElement, t) => {
    v.currentTime = t / 1000;
  }, ms);
  await expect
    .poll(() =>
      page.locator('video').evaluate((v: HTMLVideoElement) => Math.round(v.currentTime * 1000)),
    )
    .toBeCloseTo(ms, -2);
}
test('full flow: explicit launch, play, present/late, review, reload, finalization and CSV', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  let launches = 0;
  page.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/demo/sessions')) launches++;
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '프로젝트 개요', exact: true })).toBeVisible();
  expect(launches).toBe(0);
  const id = await launch(page);
  expect(launches).toBe(1);
  await expect(page.getByRole('region', { name: '출석 0명', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '데모 영상 재생', exact: true }).click();
  await expect(page.getByRole('region', { name: '출석 1명', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '일시 정지', exact: true }).click();
  await seek(page, 14000);
  await expect(page.getByRole('region', { name: '출석 4명', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '지각 1명', exact: true })).toBeVisible();
  await expect(page.locator('.face-box')).toHaveCount(6);
  await page.getByRole('combobox', { name: '학생', exact: true }).selectOption('student-7');
  await page.getByRole('combobox', { name: '출석 상태', exact: true }).selectOption('LATE');
  await page.getByRole('button', { name: '확인', exact: true }).click();
  await expect(page.getByRole('region', { name: '지각 2명', exact: true })).toBeVisible();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.screenshot({ path: 'artifacts/live-desktop.png', fullPage: true });
  await page.reload();
  await expect(page.getByRole('slider', { name: '영상 탐색' })).toBeEnabled();
  await expect
    .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThanOrEqual(14);
  await seek(page, 4000);
  await expect(page.locator('.face-box')).toHaveCount(2);
  await expect(page.getByRole('region', { name: '지각 2명', exact: true })).toBeVisible();
  await seek(page, 18000);
  await expect(page.getByRole('region', { name: '지각 3명', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '출석 확정', exact: true }).click();
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await page.getByRole('button', { name: '확정하기', exact: true }).click();
  await page.getByRole('link', { name: '출석 보고서 보기' }).click();
  await expect(page).toHaveURL(`/reports/${id}`);
  await expect(page.getByRole('region', { name: '결석 1명', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '출석률 87.5%', exact: true })).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('link', { name: 'CSV 다운로드' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('attendance-report.csv');
  await download.saveAs('artifacts/attendance-report.csv');
  await page.screenshot({ path: 'artifacts/report-desktop.png', fullPage: true });
  await page.getByRole('link', { name: '데모 영상 다시보기' }).click();
  await expect(page.getByText('읽기 전용 다시보기', { exact: false })).toBeVisible();
  let writes = 0;
  page.on('request', (r) => {
    if (r.url().endsWith('/advance')) writes++;
  });
  await seek(page, 6000);
  await page.getByRole('button', { name: '데모 영상 재생' }).click();
  await expect
    .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(7);
  expect(writes).toBe(0);
});
test('responsive video geometry, overlay toggle, keyboard and narrow layout', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/');
  await page.screenshot({ path: 'artifacts/overview-desktop.png', fullPage: true });
  await launch(page);
  await seek(page, 8000);
  await expect(page.locator('.face-box')).toHaveCount(4);
  async function aligned() {
    const geometry = await page.evaluate(() => {
      const s = document.querySelector('.video-stage')!.getBoundingClientRect(),
        l = document.querySelector('.overlay-layer')!.getBoundingClientRect(),
        v = document.querySelector('video')!,
        b = document.querySelector('.face-box')!.getBoundingClientRect();
      const scale = Math.min(s.width / v.videoWidth, s.height / v.videoHeight);
      return {
        width: l.width,
        expected: v.videoWidth * scale,
        left: l.left,
        expectedLeft: s.left + (s.width - v.videoWidth * scale) / 2,
        box: b.left,
        expectedBox: l.left + l.width * 0.125,
      };
    });
    expect(Math.abs(geometry.width - geometry.expected)).toBeLessThan(2);
    expect(Math.abs(geometry.left - geometry.expectedLeft)).toBeLessThan(2);
    expect(Math.abs(geometry.box - geometry.expectedBox)).toBeLessThan(2);
  }
  await aligned();
  await page.getByRole('button', { name: '전체 화면', exact: true }).click();
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
  await aligned();
  await page.evaluate(() => document.exitFullscreen());
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
  await page.setViewportSize({ width: 390, height: 844 });
  await aligned();
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth))
    .toBe(true);
  await page.screenshot({ path: 'artifacts/live-mobile.png', fullPage: true });
  const toggle = page.getByRole('button', { name: '인식 박스' });
  await toggle.click();
  await expect(page.getByTestId('overlay-layer')).toHaveCSS('visibility', 'hidden');
  await toggle.focus();
  await page.keyboard.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const slider = page.getByRole('slider', { name: '영상 탐색' });
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect(slider).toBeFocused();
  await page.getByRole('button', { name: '출석 확정', exact: true }).click();
  await expect(page.getByRole('button', { name: '돌아가기' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('alertdialog')).not.toBeVisible();
  await expect(page.getByRole('button', { name: '출석 확정', exact: true })).toBeFocused();
});
test('expired session and active report offer recovery', async ({ page }) => {
  await page.goto('/attendance/live/expired-session');
  await expect(page.getByRole('heading', { name: '이 데모 세션은 만료되었습니다' })).toBeVisible();
  await page.getByRole('link', { name: '새 데모 시작', exact: true }).click();
  const id = await launch(page);
  await page.goto(`/reports/${id}`);
  await expect(page.getByRole('heading', { name: '아직 출석이 진행 중입니다' })).toBeVisible();
  await page.getByRole('link', { name: '실시간 출석으로 돌아가기' }).click();
  await expect(page).toHaveURL(`/attendance/live/${id}`);
});
test('media failure is explicit and recoverable', async ({ page }) => {
  await page.route('**/demo-classroom.webm', (route) => route.abort());
  await launch(page).catch(() => {});
  await expect(page.getByText('데모 영상을 불러올 수 없습니다', { exact: true })).toBeVisible();
  await page.unroute('**/demo-classroom.webm');
  await page.getByRole('button', { name: '영상 다시 불러오기' }).click();
  await expect(page.getByRole('slider', { name: '영상 탐색' })).toBeEnabled();
  await expect(page.getByText('데모 영상을 불러올 수 없습니다', { exact: true })).not.toBeVisible();
});
test('uncertain launch reuses idempotency key and never creates on initial load', async ({
  page,
}) => {
  const keys: string[] = [];
  let first = true;
  await page.route('**/api/v1/demo/sessions', async (route) => {
    keys.push(route.request().headers()['idempotency-key']);
    if (first) {
      first = false;
      await route.fetch();
      await route.abort();
    } else await route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: '데모 시작', exact: true }).click();
  await expect(page.locator('main [role=alert]')).toContainText('네트워크');
  await page.getByRole('button', { name: '데모 시작', exact: true }).click();
  await expect(page).toHaveURL(/\/attendance\/live\//);
  expect(keys).toHaveLength(2);
  expect(keys[0]).toBe(keys[1]);
});
test('network errors stay visible and 409 reloads authoritative state', async ({
  page,
  request,
}) => {
  const id = await launch(page);
  await request.post(`/api/v1/demo/sessions/${id}/finalize`);
  await seek(page, 6000);
  await expect(page.getByRole('link', { name: '출석 보고서 보기' })).toBeVisible();
  await page.route(`**/api/v1/demo/sessions/${id}`, (r) => r.abort());
  await page.reload();
  await expect(page.locator('main [role=alert]')).toContainText('네트워크');
});
test('dismiss keeps attendance unchanged; API validates input and final reports', async ({
  request,
}) => {
  const key = crypto.randomUUID();
  const first = await request.post('/api/v1/demo/sessions', {
    headers: { 'Idempotency-Key': key },
  });
  expect(first.status()).toBe(201);
  const session = await first.json();
  const again = await request.post('/api/v1/demo/sessions', {
    headers: { 'Idempotency-Key': key },
  });
  expect((await again.json()).sessionId).toBe(session.sessionId);
  const base = `/api/v1/demo/sessions/${session.sessionId}`;
  expect((await request.get(`${base}/report`)).status()).toBe(409);
  expect((await request.post(`${base}/advance`, { data: { throughMs: 1.5 } })).status()).toBe(400);
  const advanced = await (
    await request.post(`${base}/advance`, { data: { throughMs: 14000 } })
  ).json();
  expect(
    (
      await request.post(`${base}/reviews/review-1/resolve`, {
        data: { decision: 'CONFIRM', studentId: 'unknown', status: 'PRESENT' },
      })
    ).status(),
  ).toBe(400);
  const dismissed = await (
    await request.post(`${base}/reviews/review-1/resolve`, { data: { decision: 'DISMISS' } })
  ).json();
  expect(dismissed.rows).toEqual(advanced.rows);
  await request.post(`${base}/finalize`);
  expect((await request.post(`${base}/advance`, { data: { throughMs: 18000 } })).status()).toBe(
    409,
  );
  expect((await request.get(`${base}/report.csv`)).headers()['content-type']).toContain('text/csv');
});
test('autoplay denial leaves an actionable play button', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLMediaElement.prototype.play = () =>
      Promise.reject(new DOMException('Blocked', 'NotAllowedError'));
  });
  await launch(page);
  await page.getByRole('button', { name: '데모 영상 재생' }).click();
  await expect(page.locator('.player-notice')).toContainText('자동 재생이 차단');
  await expect(page.getByRole('button', { name: '데모 영상 재생' })).toBeVisible();
});
test('ended flush saves final reached offset, and confirmation pauses playback', async ({
  page,
  request,
}) => {
  const id = await launch(page);
  await seek(page, 19000);
  await page.getByRole('button', { name: '데모 영상 재생' }).click();
  await expect
    .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.ended))
    .toBe(true);
  const reached = await page
    .locator('video')
    .evaluate((v: HTMLVideoElement) => Math.min(20000, Math.floor(v.currentTime * 1000)));
  await expect
    .poll(
      async () =>
        (await (await request.get(`/api/v1/demo/sessions/${id}`)).json()).snapshot.cursorMs,
    )
    .toBe(reached);
  await seek(page, 5000);
  await page.getByRole('button', { name: '데모 영상 재생' }).click();
  await page.getByRole('button', { name: '출석 확정', exact: true }).click();
  await expect
    .poll(() => page.locator('video').evaluate((v: HTMLVideoElement) => v.paused))
    .toBe(true);
  await page.getByRole('button', { name: '확정하기' }).click();
  await expect(page.getByRole('link', { name: '출석 보고서 보기' })).toBeVisible();
});
test('empty roster, null rates, and sparse overlays have honest states', async ({
  page,
  request,
}) => {
  const response = await request.post('/api/v1/demo/sessions', {
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  const session = await response.json();
  session.snapshot.rows = [];
  session.snapshot.summary = { present: 0, late: 0, absent: 0, pending: 0, attendanceRate: null };
  session.overlays = [
    {
      tMs: 2000,
      boxes: [
        { x: 0.125, y: 0.31, width: 0.105, height: 0.15, state: 'MATCHED', studentCode: 'STU-001' },
      ],
    },
  ];
  await page.route(`**/api/v1/demo/sessions/${session.sessionId}`, (route) =>
    route.fulfill({ json: session }),
  );
  await page.route('**/advance', (route) =>
    route.fulfill({
      json: { ...session.snapshot, cursorMs: route.request().postDataJSON().throughMs },
    }),
  );
  await page.goto(`/attendance/live/${session.sessionId}`);
  await expect(page.getByText('등록된 학생이 없습니다.', { exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: '출석률 —', exact: true })).toBeVisible();
  await expect(page.getByRole('slider', { name: '영상 탐색' })).toBeEnabled();
  await seek(page, 2000);
  await expect(page.locator('.face-box')).toHaveCount(1);
  await seek(page, 4000);
  await expect(page.locator('.face-box')).toHaveCount(0);
});
test('review conflict reloads the active session and progress can continue', async ({
  page,
  request,
}) => {
  const id = await launch(page);
  await seek(page, 14000);
  await expect(page.getByRole('button', { name: '무시', exact: true })).toBeVisible();
  await request.post(`/api/v1/demo/sessions/${id}/reviews/review-1/resolve`, {
    data: { decision: 'DISMISS' },
  });
  await page.getByRole('button', { name: '무시', exact: true }).click();
  await expect(page.getByRole('button', { name: '무시', exact: true })).not.toBeVisible();
  await seek(page, 18000);
  await expect(page.getByRole('region', { name: '지각 2명', exact: true })).toBeVisible();
});
