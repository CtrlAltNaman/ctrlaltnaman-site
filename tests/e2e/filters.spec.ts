import { test, expect, type Page } from '@playwright/test';

const count = (page: Page) => page.locator('[data-count]');
const ids = (page: Page) =>
  page.locator('[data-projects] tbody tr:not([hidden]) td.id').evaluateAll((cells) => cells.map((c) => (c.firstChild?.textContent ?? '').trim()));
const openPanel = async (page: Page) => {
  const panel = page.locator('[data-filters-panel]');
  if (!(await panel.evaluate((d: HTMLDetailsElement) => d.open))) await panel.locator(':scope > summary').click();
};

test.describe('projects filters', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/projects/');
    await openPanel(page);
  });

  test('starts with every project, newest first', async ({ page }) => {
    await expect(count(page)).toHaveText('6 of 6 projects');
    expect(await ids(page)).toEqual(['NS-001', 'NS-002', 'NS-003', 'NS-004', 'NS-005', 'NS-006']);
  });

  test('OR within a facet, AND across facets, live option counts', async ({ page }) => {
    await page.check('input[name="layers"][value="4"]');
    await expect(count(page)).toHaveText('3 of 6 projects');
    expect(page.url()).toContain('layers=4');
    await page.check('input[name="layers"][value="6"]');
    await expect(count(page)).toHaveText('5 of 6 projects');
    await page.check('input[name="platform"][value="RP2040"]');
    await expect(count(page)).toHaveText('1 of 6 projects');
    expect(await ids(page)).toEqual(['NS-004']);
    await expect(page.locator('input[name="platform"][value="STM32G4"] ~ .n')).toHaveText('1');
    await expect(page.locator('[data-chips] .chip')).toHaveCount(3);
  });

  test('chips remove filters; clear resets everything', async ({ page }) => {
    await page.check('input[name="design"][value="released"]');
    await expect(count(page)).toHaveText('2 of 6 projects');
    await page.locator('[data-chips] .chip').first().click();
    await expect(count(page)).toHaveText('6 of 6 projects');
    await page.check('input[name="fab"][value="not-fabricated"]');
    await page.fill('#q', 'usb');
    await page.click('[data-clear]');
    await expect(count(page)).toHaveText('6 of 6 projects');
    await expect(page.locator('#q')).toHaveValue('');
  });

  test('search and empty state', async ({ page }) => {
    await page.fill('#q', 'usb');
    await expect(count(page)).toHaveText('1 of 6 projects');
    expect(await ids(page)).toEqual(['NS-001']);
    await page.fill('#q', 'zzzz-no-match');
    await expect(page.locator('[data-empty]')).toBeVisible();
    await expect(page.locator('[data-projects]')).toBeHidden();
  });

  test('sort orders', async ({ page }) => {
    await page.selectOption('[data-sort]', 'oldest');
    expect((await ids(page))[0]).toBe('NS-006');
    await page.selectOption('[data-sort]', 'name');
    expect((await ids(page))[0]).toBe('NS-005');
    await page.selectOption('[data-sort]', 'complexity');
    expect(await ids(page)).toEqual(['NS-002', 'NS-003', 'NS-006', 'NS-001', 'NS-004', 'NS-005']);
  });

  test('a shared link restores filters and sort', async ({ page }) => {
    await page.goto('/projects/?design=released&sort=oldest');
    expect(await ids(page)).toEqual(['NS-005', 'NS-004']);
    await expect(page.locator('[data-sort]')).toHaveValue('oldest');
    await expect(page.locator('input[name="design"][value="released"]')).toBeChecked();
  });

  test('hostile query strings are ignored safely', async ({ page }) => {
    await page.goto('/projects/?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&sort=%22%3E%3Cscript%3E&layers=%3Cb%3E');
    await expect(page.locator('[data-sort]')).toHaveValue('newest');
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
    await expect(count(page)).toHaveText('0 of 6 projects');
  });

  test('keyboard: filters toggle with Space', async ({ page }) => {
    await page.focus('input[name="category"][value="Power electronics"]');
    await page.keyboard.press('Space');
    await expect(count(page)).toHaveText('1 of 6 projects');
  });
});

test('mobile: the filter panel starts collapsed', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'mobile only');
  await page.goto('/projects/');
  expect(await page.locator('[data-filters-panel]').evaluate((d: HTMLDetailsElement) => d.open)).toBe(false);
});
