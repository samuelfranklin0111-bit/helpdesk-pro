
import { test, expect } from '@playwright/test';

test('solicitante consegue entrar no HelpDesk Pro', async ({ page }) => {
  await page.goto('/');

  await page.locator('#email').fill('solicitante@helpdesk.local');
  await page.locator('#password').fill('Solicit12345');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/#\/painel/);
  await expect(
    page.getByRole('heading', { name: 'Resumo dos pedidos' })
  ).toBeVisible();
});

test('solicitante consegue abrir um chamado', async ({ page }) => {
  await page.goto('/');

  await page.locator('#email').fill('solicitante@helpdesk.local');
  await page.locator('#password').fill('Solicit12345');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/#\/painel/);

  await page.getByRole('link', { name: 'Pedir ajuda' }).first().click();

  await page.locator('#title').fill('Computador não liga');
  await page.locator('#description').fill(
    'O computador não liga quando pressiono o botão de energia.'
  );
  await page.locator('#category').selectOption('Hardware');

  await page.getByRole('button', { name: 'Enviar pedido' }).click();

  await expect(
    page.getByRole('heading', { name: 'Computador não liga' })
  ).toBeVisible();
});

test('solicitante consegue visualizar seus pedidos', async ({ page }) => {
  await page.goto('/');

  await page.locator('#email').fill('solicitante@helpdesk.local');
  await page.locator('#password').fill('Solicit12345');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/#\/painel/);

  await page.locator('a[href="#/chamados"]').first().click();

  await expect(page).toHaveURL(/#\/chamados$/);
  await expect(
    page.getByRole('heading', { name: 'Pedidos', exact: true })
  ).toBeVisible();

  await expect(
    page.getByRole('link', { name: /Computador não liga Pedido #/ }).first()
  ).toBeVisible();
});

test('solicitante consegue sair da conta', async ({ page }) => {
  await page.goto('/');

  await page.locator('#email').fill('solicitante@helpdesk.local');
  await page.locator('#password').fill('Solicit12345');
  await page.getByRole('button', { name: 'Entrar' }).click();

  await expect(page).toHaveURL(/#\/painel/);

  await page.locator('#logout').click();

  await expect(page.locator('#email')).toBeVisible();
  await expect(page.locator('#password')).toBeVisible();
});
