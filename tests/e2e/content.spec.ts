import { test, expect } from '@playwright/test';

test.describe('honest status and demo labelling', () => {
  test('every demo project says so on its page', async ({ page }) => {
    for (const slug of ['esp32-s3-dev-board', 'power-management-board', 'can-fd-node']) {
      await page.goto(`/projects/${slug}/`);
      await expect(page.getByRole('note').filter({ hasText: 'Demonstration entry' })).toBeVisible();
      await expect(page.locator('.status3')).toContainText('Not fabricated');
      await expect(page.locator('.status3')).toContainText('Not tested');
    }
  });

  test('homepage hides the record panel while no board is fabricated', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.record')).toHaveCount(0);
  });

  test('planned tests show "Not run", never a result', async ({ page }) => {
    await page.goto('/projects/esp32-s3-dev-board/');
    const results = page.locator('#testing td.res');
    await expect(results).toHaveCount(4);
    for (const text of await results.allInnerTexts()) expect(text.trim().toLowerCase()).toBe('not run');
    await expect(page.locator('#testing')).toContainText('No measurements exist yet');
  });

  test('placeholder copy is visibly marked', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.tag--red', { hasText: 'placeholder' }).first()).toBeVisible();
  });

  test('external links that are not configured are not shown', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('link', { name: /GitHub|LinkedIn|Résumé/ })).toHaveCount(0);
  });
});

test.describe('project page structure', () => {
  test('sections without data are hidden and the index matches', async ({ page }) => {
    await page.goto('/projects/dual-h-bridge-motor-controller/');
    for (const id of ['overview', 'objectives', 'decisions', 'testing', 'files']) await expect(page.locator(`#${id}`)).toHaveCount(0);
    await expect(page.locator('#specs')).toHaveCount(1);
    await expect(page.locator('.toc')).toHaveCount(0); // a single section needs no index
  });

  test('the full demo project shows every documented section in order', async ({ page }) => {
    await page.goto('/projects/esp32-s3-dev-board/');
    const index = await page.locator('.toc a').allInnerTexts();
    expect(index).toEqual(['Overview', 'Objectives & requirements', 'Specifications', 'Design decisions', 'Manufacturing', 'Testing & validation', 'Challenges & lessons', 'Files & links']);
    const numbers = await page.locator('.sheet h2.sh .sn').allInnerTexts();
    expect(numbers).toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
  });

  test('images are optimised and described', async ({ page }) => {
    await page.goto('/projects/esp32-s3-dev-board/');
    const hero = page.locator('.p-hero picture');
    await expect(hero.locator('source[type="image/avif"]')).toHaveCount(1);
    await expect(hero.locator('img')).toHaveAttribute('alt', /62 by 40 millimetre/);
  });

  test('a listed download is served with its real size', async ({ page, request }) => {
    await page.goto('/projects/esp32-s3-dev-board/');
    const link = page.locator('#files a.dl').first();
    const href = await link.getAttribute('href');
    expect(href).toBe('/files/esp32-s3-dev-board/files/download-test.csv');
    const res = await request.get(href!);
    expect(res.status()).toBe(200);
    const body = await res.body();
    expect(body.toString()).toContain('DEMONSTRATION FILE');
    await expect(page.locator('#files .sz').first()).toHaveText(`${body.length} B`);
  });

  test('unlisted files in the content folder are not reachable', async ({ request }) => {
    for (const path of ['/files/esp32-s3-dev-board/project.yaml', '/files/esp32-s3-dev-board/files/', '/files/../site.yaml', '/demo-content/site.yaml']) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(404);
    }
  });

  test('previous / next navigation links real projects', async ({ page }) => {
    await page.goto('/projects/power-management-board/');
    await page.locator('.pager a', { hasText: 'Next' }).click();
    await expect(page).toHaveURL(/\/projects\/dual-h-bridge-motor-controller\/$/);
  });
});

test.describe('theme', () => {
  test('toggle switches theme and remembers it across pages', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.locator('[data-theme-toggle]').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.goto('/projects/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('[data-theme-toggle]')).toContainText('Dark');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every project is listed and JS-only controls are hidden', async ({ page }) => {
    await page.goto('/projects/');
    await expect(page.locator('[data-projects] tbody tr')).toHaveCount(6);
    await expect(page.locator('[data-filters-panel]')).toBeHidden();
    await expect(page.locator('[data-theme-toggle]')).toBeHidden();
    await expect(page.locator('[data-projects] tbody tr').first()).toContainText('NS-001');
  });
});
