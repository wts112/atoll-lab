import { expect, test } from '@playwright/test';

test('judgments remain explainable across examples and context changes', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  const input = page.getByLabel('试着输入几个字母');
  const decision = page.getByRole('region', { name: '最终决策' });
  await input.fill('github');
  await expect(decision.getByText('自动纠正', { exact: true })).toBeVisible();
  await expect(input).toHaveValue('github');
  await input.fill('me');
  await expect(decision.getByText('保守放行', { exact: true })).toBeVisible();
  for (const sample of ['useState', 'user_id']) {
    await page.getByRole('button', { name: sample, exact: true }).click();
    await expect(decision.getByText('硬性排除', { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'hELLO', exact: true }).click();
  await expect(decision.getByText('自动纠正', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'nihao', exact: true }).click();
  await page.getByRole('button', { name: '英文态', exact: true }).click();
  await expect(decision.getByText('自动纠正', { exact: true })).toBeVisible();
  await page.getByLabel('模拟场景').selectOption('password');
  await expect(decision.getByText('硬性排除', { exact: true })).toBeVisible();
  await page.getByLabel('模拟场景').selectOption('ide');
  await page.getByRole('button', { name: '中文态', exact: true }).click();
  await input.fill('<script>alert(1)</script>');
  await expect(decision.getByText('硬性排除', { exact: true })).toBeVisible();
  await input.fill('');
  await expect(page.getByText('等你输入，先不下结论。')).toBeVisible();
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('island and clipboard simulations are usable, including keyboard dismissal', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '展开灵动岛' }).click();
  await expect(page.getByRole('link', { name: '输入判定实验室', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '拖入文件演示' }).click();
  await expect(page.getByText('3 个示例文件 · 不读取本机文件')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: '展开灵动岛' })).toBeVisible();
  await page.getByRole('button', { name: '模拟连续复制 3 次' }).click();
  const paste = page.getByRole('button', { name: '粘贴下一条' });
  await expect(paste).toBeEnabled();
  for (let i = 0; i < 3; i++) await paste.click();
  await expect(paste).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('network jitter reduces the measured budget and recovers', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '注入 25ms 抖动' }).click();
  const rate = async () => Number.parseFloat(await page.getByLabel('速率预算', { exact: true }).textContent() ?? '');
  await expect.poll(rate, { timeout: 1000 }).toBeLessThan(8);
  await expect.poll(rate, { timeout: 3000 }).toBe(8);
  await page.getByRole('button', { name: '恢复', exact: true }).click();
  await expect.poll(rate).toBe(8);
});
