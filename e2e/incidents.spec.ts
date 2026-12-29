import { expect, test } from '@playwright/test';
import { Account, admin, call, createUser, openAs, signIn } from './support';

let boss: Account;
let reporter: Account;
let engineer: Account;

test.beforeAll(async ({ request }) => {
  boss = await admin(request);
  reporter = await createUser(request, boss.token, 'Rita', 1);
  engineer = await createUser(request, boss.token, 'Eric', 2);
});

test('an incident goes from report to resolution, and both sides see it live', async ({ browser, request }) => {
  const title = `Badge reader offline ${Date.now()}`;
  const staff = await openAs(browser, engineer);
  await staff.getByRole('link', { name: 'Incidents' }).click();
  const user = await signIn(browser, reporter);

  await user.goto('/incidents/create');
  await user.getByLabel('Title').fill(title);
  await user.getByLabel('Description').fill('The badge reader of the north door shows a red light since 9 am.');
  await user.getByRole('button', { name: 'Submit Incident' }).click();

  // The Engineer's list was already open: the row arrives without a reload
  const row = staff.getByRole('row').filter({ hasText: title });
  await expect(row).toBeVisible();
  await row.getByRole('link', { name: 'View Details' }).click();
  await expect(staff.getByRole('heading', { name: title })).toBeVisible();
  const id = staff.url().split('/').pop()!;

  await user.goto(`/incidents/${id}`);
  await expect(user.getByText('● Live')).toBeVisible();
  // Reporters get no staff tools
  await expect(user.getByRole('heading', { name: 'Workflow' })).toHaveCount(0);

  // Classified and assigned on its own, to this Engineer unless a less busy one exists
  await expect(user.locator('.meta-row', { hasText: 'Category:' })).toContainText('Access');
  await expect(user.locator('.meta-row', { hasText: 'Assigned Engineer:' })).toContainText('Support engineer');
  await expect(staff.getByText(/Auto-assigned to/)).toBeVisible();
  await expect(staff.getByRole('button', { name: 'Move to In Progress' })).toBeVisible();
  const take = staff.getByRole('button', { name: 'Assign to me' });
  if (await take.isVisible()) await take.click();
  await staff.getByRole('button', { name: 'Move to In Progress' }).click();
  await expect(user.locator('.badge', { hasText: 'In Progress' })).toBeVisible();

  // A colleague's comment arrives while the Engineer is writing: the draft stays
  await staff.getByLabel('Add a comment').fill('Draft being written');
  await call(request, boss.token, 'POST', `/incidents/${id}/comments`, { message: 'Spare reader in stock' });
  await expect(staff.locator('.comment-message', { hasText: 'Spare reader in stock' })).toBeVisible();
  await expect(staff.getByLabel('Add a comment')).toHaveValue('Draft being written');

  await staff.getByLabel('How was it fixed?').fill('Replaced the reader power supply.');
  await staff.getByRole('button', { name: 'Move to Resolved' }).click();
  await expect(user.getByText('Replaced the reader power supply.')).toBeVisible();
});

test('a Reporter cannot reach the incidents and pages of others', async ({ browser, request }) => {
  const incident = await call(request, engineer.token, 'POST', '/incidents',
    { title: 'Private to staff', description: 'Reported by the Engineer', priority: 1, category: 99 });
  const user = await openAs(browser, reporter);

  await user.goto(`/incidents/${incident.id}`);
  await expect(user.getByRole('heading', { name: 'Incident Not Found' })).toBeVisible();
  await user.goto('/admin/users');
  await expect(user).not.toHaveURL(/admin/);
  await expect(user.getByRole('link', { name: 'Insights' })).toHaveCount(0);
});

test('a significant security incident gets its NIS2 deadlines', async ({ browser, request }) => {
  const incident = await call(request, engineer.token, 'POST', '/incidents',
    { title: 'Stolen laptop', description: 'An unencrypted laptop with customer files was stolen', priority: 3, category: 3 });
  // The AI triage may have moved it: staff decide
  await call(request, engineer.token, 'PUT', `/incidents/${incident.id}/classification`, { category: 3, priority: 3 });
  const staff = await openAs(browser, engineer);
  await staff.goto(`/incidents/${incident.id}`);

  await staff.getByRole('button', { name: 'Declare significant' }).click();
  await staff.getByLabel('Why is it significant?').fill('Customer files exposed');
  await staff.getByRole('button', { name: 'Start the deadlines' }).click();
  const steps = staff.locator('app-incident-regulatory .steps li');
  await expect(steps).toHaveCount(3);
  await expect(steps.nth(0)).toContainText(/2[34] h.* left|1 d left/);

  await staff.getByLabel('Reference given by the authority').fill('CSIRT-2026-17');
  await staff.getByRole('button', { name: 'Record: Early warning (24 h)' }).click();
  await expect(steps.nth(0)).toContainText('Sent in time');
  await expect(steps.nth(0)).toContainText('CSIRT-2026-17');
  await expect(staff.locator('.timeline-trail')).toContainText('CSIRT-2026-17');
});

test('an Admin erases a person, whose name disappears from incidents', async ({ browser, request }) => {
  const leaver = await createUser(request, boss.token, 'Lea', 1);
  const incident = await call(request, leaver.token, 'POST', '/incidents',
    { title: 'Desk lamp', description: `Please call ${leaver.name.toLowerCase()} or write to ${leaver.email}`, priority: 1, category: 99 });

  const page = await openAs(browser, boss);
  await page.goto('/admin/users');
  const row = page.getByRole('row').filter({ hasText: leaver.email });
  const download = page.waitForEvent('download');
  await row.getByRole('button', { name: 'Export data' }).click();
  expect((await download).suggestedFilename()).toContain('personal-data');

  await row.getByRole('button', { name: 'Erase' }).click();
  const confirm = page.getByRole('button', { name: 'Erase for good' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel(/to confirm/).fill(leaver.email);
  await confirm.click();
  await expect(page.getByText(/Erased: 1 incident\(s\) masked/)).toBeVisible();

  const masked = await call(request, boss.token, 'GET', `/incidents/${incident.id}`);
  expect(masked.description).toBe('Please call [name] or write to [email]');
});
