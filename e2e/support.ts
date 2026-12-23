import { APIRequestContext, APIResponse, Browser, Page, expect } from '@playwright/test';

export const API = process.env['E2E_API_URL'] ?? process.env['E2E_BASE_URL'] ?? 'http://localhost:8080';

export interface Account {
  id: string;
  name: string;
  email: string;
  password: string;
  token: string;
  // What the site keeps after signing in
  session: unknown;
}

const unique = () => `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`;

async function ok(response: APIResponse): Promise<any> {
  expect(response.ok(), `${response.url()} answered ${response.status()}: ${await response.text()}`).toBeTruthy();
  return (await response.json()).data;
}

export async function call(request: APIRequestContext, token: string, method: 'GET' | 'POST' | 'PUT', path: string, data?: unknown) {
  return ok(await request.fetch(`${API}/api${path}`, { method, data, headers: { Authorization: `Bearer ${token}` } }));
}

// Sign-in and registration are limited per minute (brute-force protection): wait for the next window
async function auth(request: APIRequestContext, path: string, data: unknown) {
  let response = await request.post(`${API}/api/auth/${path}`, { data });
  for (let i = 0; i < 7 && response.status() === 429; i++) {
    await new Promise(resolve => setTimeout(resolve, 10_000));
    response = await request.post(`${API}/api/auth/${path}`, { data });
  }
  return ok(response);
}

const login = (request: APIRequestContext, email: string, password: string) => auth(request, 'login', { email, password });

export async function admin(request: APIRequestContext): Promise<Account> {
  const email = process.env['E2E_ADMIN_EMAIL'] ?? '';
  const password = process.env['E2E_ADMIN_PASSWORD'] ?? '';
  expect(email && password, 'E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD are required').toBeTruthy();
  const session = await login(request, email, password);
  return { id: session.userId, name: session.fullName, email, password, token: session.accessToken, session };
}

// role: 1 Reporter, 2 Engineer
export async function createUser(request: APIRequestContext, adminToken: string, name: string, role: 1 | 2): Promise<Account> {
  const id = unique();
  const fullName = `${name} ${id}`;
  const email = `${name.toLowerCase()}.${id}@e2e.test`;
  const password = `E2e-${id}-Pass`;
  await auth(request, 'register', { fullName, email, password });
  const users: { id: string; email: string }[] = await call(request, adminToken, 'GET', '/users');
  const user = users.find(u => u.email === email)!;
  if (role !== 1) {
    await call(request, adminToken, 'PUT', `/users/${user.id}/role`, { role });
  }
  const session = await login(request, email, password);
  return { id: user.id, name: fullName, email, password, token: session.accessToken, session };
}

// A separate browser profile, already signed in
export async function openAs(browser: Browser, account: Account): Promise<Page> {
  const context = await browser.newContext();
  await context.addInitScript(session => {
    if (!localStorage.getItem('auth_session')) localStorage.setItem('auth_session', session);
  }, JSON.stringify(account.session));
  const page = await context.newPage();
  await page.goto('/dashboard');
  await expect(page.getByText('● Live')).toBeVisible();
  return page;
}

export async function signIn(browser: Browser, account: Account): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto('/login');
  await page.getByLabel('Email Address').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/dashboard/);
  // Live updates are part of what is tested: wait for the connection
  await expect(page.getByText('● Live')).toBeVisible();
  return page;
}
