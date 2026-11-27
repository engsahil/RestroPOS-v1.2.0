import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173/';

const failures = [];
const checks = [];
const ok = (name, condition) => { checks.push({ name, pass: !!condition }); if (!condition) failures.push(name); };
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
page.setDefaultTimeout(12000);
page.on('pageerror', (error) => failures.push(`browser page error: ${error.message}`));
page.on('console', (message) => { if (message.type() === 'error') failures.push(`console error: ${message.text()}`); });
try {
  await page.goto(baseUrl, { waitUntil: 'networkidle' });
  ok('signup screen renders', await page.getByRole('heading', { name: 'Create Account' }).isVisible());
  const packageMeta = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
  const packageLock = JSON.parse(await fs.readFile(path.join(root, 'package-lock.json'), 'utf8'));
  ok('package and lockfile root versions are synchronized at 1.2.0', packageMeta.version === '1.2.0' && packageLock.version === packageMeta.version && packageLock.packages?.['']?.version === packageMeta.version);
  const visibleVersion = await page.locator('.app-version').innerText();
  const manifestVersion = await page.evaluate(async () => (await (await fetch('/manifest.webmanifest')).json()).version);
  ok('corner indicator and PWA metadata show v1.2.0', visibleVersion === 'v1.2.0' && manifestVersion === '1.2.0');
  const signupCopy = await page.locator('.auth-panel').innerText();
  const signupFieldsPresent = await Promise.all(['Full Name', 'Business Name', 'Password', 'Confirm Password'].map(async (label) => (await page.getByPlaceholder(label).count()) > 0));
  ok('signup copy follows the requested labels and excludes version text', ['Create Account', 'Get started with RestroPOS', 'Sign Up', 'Already have an account? Login'].every((label) => signupCopy.includes(label)) && signupFieldsPresent.every(Boolean) && !/version|1\.2\.0/i.test(signupCopy));
  const signupToggleInitial = await page.evaluate(() => {
    const password = document.querySelector('#signup-password');
    const confirm = document.querySelector('#signup-confirm-password');
    const buttons = [...document.querySelectorAll('.auth-form-wrap .auth-form .input-action')];
    return {
      types: [password?.type, confirm?.type],
      buttonTypes: buttons.map((button) => button.type),
      pressed: buttons.map((button) => button.getAttribute('aria-pressed')),
      labels: buttons.map((button) => button.getAttribute('aria-label')),
      controls: buttons.map((button) => button.getAttribute('aria-controls')),
    };
  });
  ok('Signup visibility controls start hidden and are accessible non-submit buttons', signupToggleInitial.types.join(',') === 'password,password' && signupToggleInitial.buttonTypes.join(',') === 'button,button' && signupToggleInitial.pressed.join(',') === 'false,false' && signupToggleInitial.labels.join(',') === 'Show Password,Show Confirm Password' && signupToggleInitial.controls.every((value) => value === 'signup-password signup-confirm-password'));
  const authTypography = await page.evaluate(async () => {
    const heading = document.querySelector('.auth-form-wrap h1');
    const input = document.querySelector('.input-with-icon input');
    const button = document.querySelector('.auth-submit');
    const loaded = await Promise.all([
      document.fonts.load('800 32px "Plus Jakarta Sans Variable"'),
      document.fonts.load('400 14px "DM Sans Variable"'),
      document.fonts.load('600 14px "DM Sans Variable"'),
    ]);
    const fontFiles = performance.getEntriesByType('resource').filter((entry) => entry.name.endsWith('.woff2'));
    return {
      headingFamily: getComputedStyle(heading).fontFamily,
      headingWeight: getComputedStyle(heading).fontWeight,
      inputFamily: getComputedStyle(input).fontFamily,
      inputWeight: getComputedStyle(input).fontWeight,
      buttonFamily: getComputedStyle(button).fontFamily,
      buttonWeight: getComputedStyle(button).fontWeight,
      loaded: loaded.every((faces) => faces.length > 0),
      localFiles: fontFiles.length > 0 && fontFiles.every((entry) => new URL(entry.name).origin === location.origin),
    };
  });
  ok('Group 02 fonts load locally at requested variable weights', authTypography.loaded && authTypography.localFiles);
  ok('authentication uses Jakarta 800 and DM Sans 400/600', authTypography.headingFamily.includes('Plus Jakarta Sans Variable') && authTypography.headingWeight === '800' && authTypography.inputFamily.includes('DM Sans Variable') && authTypography.inputWeight === '400' && authTypography.buttonFamily.includes('DM Sans Variable') && authTypography.buttonWeight === '600');
  await page.getByPlaceholder('Full Name').fill('QA Administrator');
  await page.getByPlaceholder('Business Name').fill('QA Bistro');
  await page.getByPlaceholder('Password', { exact: true }).fill('SecurePass123!');
  await page.getByPlaceholder('Confirm Password').fill('SecurePass123!');
  const signupEyeButtons = page.locator('.auth-form-wrap .auth-form .input-action');
  await signupEyeButtons.nth(0).click();
  const shownFromPassword = await page.evaluate(() => ({
    types: [document.querySelector('#signup-password')?.type, document.querySelector('#signup-confirm-password')?.type],
    pressed: [...document.querySelectorAll('.auth-form-wrap .auth-form .input-action')].map((button) => button.getAttribute('aria-pressed')),
    labels: [...document.querySelectorAll('.auth-form-wrap .auth-form .input-action')].map((button) => button.getAttribute('aria-label')),
    values: [document.querySelector('#signup-password')?.value, document.querySelector('#signup-confirm-password')?.value],
    submitVisible: !!document.querySelector('.auth-form-wrap h1') && !!document.querySelector('.auth-submit'),
  }));
  ok('Password eye reveals both signup inputs and synchronizes their accessible states', shownFromPassword.types.join(',') === 'text,text' && shownFromPassword.pressed.join(',') === 'true,true' && shownFromPassword.labels.join(',') === 'Hide Password,Hide Confirm Password' && shownFromPassword.values.join(',') === 'SecurePass123!,SecurePass123!' && shownFromPassword.submitVisible);
  await signupEyeButtons.nth(1).click();
  const hiddenFromConfirm = await page.evaluate(() => ({
    types: [document.querySelector('#signup-password')?.type, document.querySelector('#signup-confirm-password')?.type],
    pressed: [...document.querySelectorAll('.auth-form-wrap .auth-form .input-action')].map((button) => button.getAttribute('aria-pressed')),
    values: [document.querySelector('#signup-password')?.value, document.querySelector('#signup-confirm-password')?.value],
    heading: document.querySelector('.auth-form-wrap h1')?.textContent,
  }));
  ok('Confirm Password eye hides both signup inputs while preserving their values', hiddenFromConfirm.types.join(',') === 'password,password' && hiddenFromConfirm.pressed.join(',') === 'false,false' && hiddenFromConfirm.values.join(',') === 'SecurePass123!,SecurePass123!' && hiddenFromConfirm.heading === 'Create Account');
  await signupEyeButtons.nth(1).click();
  await signupEyeButtons.nth(0).click();
  const toggledBack = await page.evaluate(() => ({
    types: [document.querySelector('#signup-password')?.type, document.querySelector('#signup-confirm-password')?.type],
    values: [document.querySelector('#signup-password')?.value, document.querySelector('#signup-confirm-password')?.value],
  }));
  ok('Both signup eyes operate the same show/hide state', toggledBack.types.join(',') === 'password,password' && toggledBack.values.join(',') === 'SecurePass123!,SecurePass123!');
  await page.getByRole('button', { name: 'Sign Up' }).click();
  await page.getByRole('heading', { name: 'Make it yours' }).waitFor();
  ok('signup creates first local administrator', true);
  ok('v1.2.0 indicator remains visible during first-run setup', await page.locator('.app-version').innerText() === 'v1.2.0');
  const createdDbVersion = await page.evaluate(() => JSON.parse(localStorage.getItem('restropos.localdb') || '{}'));
  ok('signup saves version 1.2.0 without changing schema version', createdDbVersion.appVersion === '1.2.0' && createdDbVersion.schemaVersion === 1 && createdDbVersion.users?.length === 1);
  await page.getByRole('button', { name: /Continue to RestroPOS/ }).click();
  await page.getByRole('heading', { name: /Good .* QA/ }).waitFor({ timeout: 15000 });
  ok('first-run setup completes', true);
  const workspaceTypography = await page.evaluate(() => ({
    pageHeading: [getComputedStyle(document.querySelector('.page-heading h1')).fontFamily, getComputedStyle(document.querySelector('.page-heading h1')).fontWeight],
    sectionHeading: [getComputedStyle(document.querySelector('.panel-header h2')).fontFamily, getComputedStyle(document.querySelector('.panel-header h2')).fontWeight],
    navWeight: getComputedStyle(document.querySelector('.sidebar-link')).fontWeight,
    buttonWeight: getComputedStyle(document.querySelector('.button')).fontWeight,
    metricLabelWeight: getComputedStyle(document.querySelector('.metric-top')).fontWeight,
    metricWeight: getComputedStyle(document.querySelector('.metric-card > strong')).fontWeight,
  }));
  ok('Group 02 typography is applied across the workspace', workspaceTypography.pageHeading[0].includes('Plus Jakarta Sans Variable') && workspaceTypography.pageHeading[1] === '700' && workspaceTypography.sectionHeading[0].includes('Plus Jakarta Sans Variable') && workspaceTypography.sectionHeading[1] === '600' && workspaceTypography.navWeight === '500' && workspaceTypography.buttonWeight === '600' && workspaceTypography.metricLabelWeight === '500' && workspaceTypography.metricWeight === '600');
  ok('dashboard starts with real zero data', await page.getByText('Total Customers').isVisible());

  await page.getByRole('button', { name: 'Categories', exact: true }).click();
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await page.getByLabel('Category name').fill('Beverages');
  await page.getByRole('dialog').getByRole('button', { name: 'Create category' }).click();
  await page.getByText('Beverages', { exact: true }).first().waitFor();
  ok('category creation works', true);
  await page.getByRole('button', { name: 'Add subcategory', exact: true }).click();
  await page.getByLabel('Category name').fill('Soft Drinks');
  await page.getByLabel('Parent category').selectOption({ label: 'Beverages' });
  await page.getByRole('dialog').getByRole('button', { name: 'Create category' }).click();
  await page.getByText('Soft Drinks', { exact: true }).waitFor();
  ok('subcategory creation works', true);

  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await page.getByRole('button', { name: 'Add product', exact: true }).click();
  await page.getByLabel('Product name').fill('Cola');
  await page.getByLabel('Category').selectOption({ label: '↳ Soft Drinks' });
  await page.getByLabel('SKU', { exact: true }).fill('COLA-BASE');
  await page.getByRole('button', { name: /Add variant/ }).click();
  await page.getByLabel('Option name').nth(0).fill('Small');
  await page.getByLabel('Selling price').nth(0).fill('120');
  await page.getByLabel('SKU', { exact: true }).nth(1).fill('COLA-S');
  await page.getByRole('button', { name: /Add variant/ }).click();
  await page.getByLabel('Option name').nth(1).fill('Large');
  await page.getByLabel('Selling price').nth(1).fill('200');
  await page.getByLabel('SKU', { exact: true }).nth(2).fill('COLA-L');
  await page.getByRole('button', { name: 'Create product' }).click();
  await page.getByText('Cola', { exact: true }).first().waitFor();
  ok('product and priced variants save', true);

  await page.getByRole('button', { name: 'POS', exact: true }).click();
  await page.getByRole('button', { name: /Cola/ }).first().click();
  await page.getByRole('heading', { name: 'Choose Cola' }).waitFor();
  await page.getByRole('button', { name: /Small.*120/ }).click();
  await page.getByRole('button', { name: 'Add to order' }).click();
  ok('POS variant selection adds item to cart', await page.getByText('Current order').isVisible());
  await page.getByRole('button', { name: /Complete sale/ }).click();
  await page.getByRole('heading', { name: 'Sale complete' }).waitFor();
  ok('POS checkout stores sale', await page.getByText('Order saved').isVisible());
  await page.getByRole('button', { name: 'New order' }).click();
  await page.getByRole('button', { name: 'Sales', exact: true }).click();
  await page.getByText(/RP-/).first().waitFor();
  ok('sales history shows POS transaction', true);
  const tableTypography = await page.evaluate(() => ({
    heading: getComputedStyle(document.querySelector('.data-table th')).fontWeight,
    content: getComputedStyle(document.querySelector('.data-table td')).fontWeight,
  }));
  ok('tables use DM Sans medium headings and regular content', tableTypography.heading === '500' && tableTypography.content === '400');

  await page.getByRole('button', { name: 'Customers', exact: true }).click();
  await page.getByRole('button', { name: 'Add customer', exact: true }).click();
  await page.getByLabel('Full name').fill('Amina Customer');
  await page.getByLabel('Phone number').fill('03001234567');
  await page.getByRole('dialog').getByRole('button', { name: 'Add customer' }).click();
  await page.getByText('Amina Customer').waitFor();
  ok('customer creation works', true);

  await page.getByRole('button', { name: 'Inventory', exact: true }).click();
  await page.getByRole('button', { name: 'Add inventory item' }).click();
  await page.getByLabel('Ingredient name').fill('Coffee beans');
  await page.getByLabel('Quantity').fill('4');
  await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByText('Coffee beans').first().waitFor();
  ok('inventory item creation works', true);

  await page.getByRole('button', { name: 'Users', exact: true }).click();
  await page.getByRole('button', { name: 'Add cashier' }).click();
  await page.getByLabel('Full name').fill('QA Cashier');
  await page.getByLabel('Username').fill('cashier');
  await page.getByLabel('Temporary password').fill('CashierPass123!');
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.getByText('QA Cashier').waitFor();
  ok('cashier account creation works', true);
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign In' }).waitFor();
  const loginCopy = await page.locator('.auth-panel').innerText();
  const loginFieldsPresent = await Promise.all(['Email or Username', 'Password'].map(async (label) => (await page.getByPlaceholder(label).count()) > 0));
  ok('login copy follows the requested labels and excludes version text', ['Sign In', 'Sign in to your local restaurant workspace', 'Remember Me', 'Forgot Password?', 'Login'].every((label) => loginCopy.includes(label)) && loginFieldsPresent.every(Boolean) && !/version|1\.2\.0/i.test(loginCopy));
  ok('v1.2.0 indicator remains visible on Login', await page.locator('.auth-screen .app-version').innerText() === 'v1.2.0');
  await page.getByPlaceholder('Email or Username').fill('cashier');
  await page.getByPlaceholder('Password').fill('CashierPass123!');
  const loginEye = page.locator('.login-form .input-action');
  await loginEye.click();
  const loginVisible = await page.locator('.login-form input[placeholder="Password"]').getAttribute('type');
  await loginEye.click();
  const loginHidden = await page.locator('.login-form input[placeholder="Password"]').getAttribute('type');
  ok('login password visibility remains an independent toggle', loginVisible === 'text' && loginHidden === 'password' && await page.getByPlaceholder('Password').inputValue() === 'CashierPass123!');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.getByRole('heading', { name: 'Point of Sale' }).waitFor();
  ok('cashier login succeeds and lands on POS', true);
  ok('cashier default nav is restricted', !(await page.getByRole('button', { name: 'Users', exact: true }).count()));
  await page.evaluate(() => { window.location.hash = 'users'; });
  await page.waitForTimeout(250);
  ok('restricted hash does not expose Users module', !(await page.getByRole('heading', { name: 'Users & permissions' }).count()));

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByPlaceholder('Email or Username').fill('qa administrator');
  await page.getByPlaceholder('Password').fill('SecurePass123!');
  await page.getByRole('button', { name: 'Login' }).click();
  await page.getByRole('button', { name: 'Dashboard', exact: true }).waitFor();
  ok('administrator can sign back in using local credentials', true);

  await page.getByRole('button', { name: 'POS', exact: true }).click();
  await page.getByRole('button', { name: /Cola/ }).first().click();
  await page.getByRole('button', { name: /Small.*120/ }).click();
  await page.getByRole('button', { name: 'Add to order' }).click();
  await page.locator('.order-type-selector button').nth(2).click();
  await page.getByLabel('Delivery address').fill('12 Example Street, Lahore');
  await page.getByLabel('Amount received').fill('40');
  await page.getByRole('button', { name: /Complete sale/ }).click();
  await page.getByRole('heading', { name: 'Sale complete' }).waitFor();
  ok('delivery checkout records partial payment and address', await page.getByText('Order saved').isVisible());
  const popupPromise = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Print receipt/ }).click();
  const receiptPage = await popupPromise;
  await receiptPage.waitForLoadState('domcontentloaded');
  ok('receipt print view opens with transaction title', (await receiptPage.title()).includes('Receipt RP-'));
  await receiptPage.close();
  await page.getByRole('button', { name: 'New order' }).click();

  await page.getByRole('button', { name: 'Deliveries', exact: true }).click();
  await page.getByRole('button', { name: 'Manage' }).first().click();
  await page.getByLabel('Assigned delivery person').fill('Test Rider');
  await page.getByLabel('Delivery status').selectOption('out-for-delivery');
  await page.getByRole('button', { name: 'Save delivery' }).click();
  await page.getByText('Test Rider').waitFor();
  ok('delivery assignment and status update persist', true);

  await page.getByRole('button', { name: 'Payments', exact: true }).click();
  await page.getByRole('button', { name: 'Manage' }).first().click();
  await page.getByLabel('Method').selectOption({ label: 'Card' });
  await page.getByRole('button', { name: 'Save payment' }).click();
  ok('partial payment can be completed from Payments', await page.getByText('paid', { exact: true }).count() > 0);
  await page.getByRole('button', { name: 'Close' }).click();

  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'Data management' }).click();
  await page.getByRole('button', { name: 'Import data' }).click();
  await page.locator('.import-modal input[type="file"]').setInputFiles(path.join(root, 'qa/fixtures/import.csv'));
  await page.getByText('1 records detected').waitFor();
  await page.getByRole('button', { name: 'Import 1 records' }).click();
  await page.getByRole('heading', { name: 'Import complete' }).waitFor();
  const importedLegacySale = await page.evaluate(() => JSON.parse(localStorage.getItem('restropos.localdb') || '{}').transactions?.find((item) => item.id === 'OLD-001'));
  ok('CSV import maps legacy sales amount and summarizes accepted records', await page.locator('.import-summary-grid > div:nth-child(2) strong').textContent() === '1' && importedLegacySale?.total === 250 && importedLegacySale?.imported === true);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Import data' }).click();
  await page.locator('.import-modal input[type="file"]').setInputFiles(path.join(root, 'qa/fixtures/duplicate-invalid.csv'));
  await page.getByText('2 records detected').waitFor();
  await page.getByRole('button', { name: 'Review import summary' }).click();
  await page.getByRole('heading', { name: 'Import review complete' }).waitFor();
  ok('duplicate and invalid rows are reported without importing', await page.locator('.import-summary-grid > div:nth-child(3) strong').textContent() === '1' && await page.locator('.import-summary-grid > div:nth-child(4) strong').textContent() === '1');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByRole('button', { name: 'Import data' }).click();
  await page.locator('.import-type-row select').selectOption({ label: 'Products' });
  await page.locator('.import-modal input[type="file"]').setInputFiles(path.join(root, 'qa/fixtures/products.json'));
  await page.getByText('1 records detected').waitFor();
  await page.getByRole('button', { name: 'Import 1 records' }).click();
  await page.getByRole('heading', { name: 'Import complete' }).waitFor();
  const importedJsonProduct = await page.evaluate(() => JSON.parse(localStorage.getItem('restropos.localdb') || '{}').products?.find((item) => item.sku === 'JSON-GINGER-ALE'));
  ok('JSON product import maps category and variant data', await page.locator('.import-summary-grid > div:nth-child(2) strong').textContent() === '1' && importedJsonProduct?.sellingPrice === 185.5 && importedJsonProduct?.variants?.[0]?.sku === 'JSON-GINGER-500' && !!importedJsonProduct?.categoryId);
  await page.getByRole('button', { name: 'Done' }).click();
  const [salesDownload] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export sales' }).click()]);
  ok('sales CSV export starts', salesDownload.suggestedFilename().endsWith('.csv'));
  const [backupDownload] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup' }).click()]);
  const backupPath = await backupDownload.path();
  ok('versioned JSON backup export starts', backupDownload.suggestedFilename().includes('RestroPOS-backup'));
  const beforeMergeIds = await page.evaluate(() => JSON.parse(localStorage.getItem('restropos.localdb') || '{}').transactions?.map((item) => item.id) || []);
  await page.locator('.restore-file-card input[type="file"]').setInputFiles({ name: 'qa-backup.json', mimeType: 'application/json', buffer: await fs.readFile(backupPath) });
  await page.getByRole('dialog', { name: 'Restore backup' }).waitFor();
  await page.getByRole('button', { name: 'Merge backup' }).click();
  const mergeMessageVisible = await page.getByText('Backup merged without overwriting existing records.').isVisible();
  const afterMergeIds = await page.evaluate(() => JSON.parse(localStorage.getItem('restropos.localdb') || '{}').transactions?.map((item) => item.id) || []);
  ok('backup validation and merge preserve existing record IDs without duplicating them', mergeMessageVisible && afterMergeIds.length === beforeMergeIds.length && beforeMergeIds.every((id) => afterMergeIds.includes(id)));

  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.getByRole('button', { name: 'Save appearance' }).click();
  ok('theme updates the active workspace', await page.evaluate(() => document.documentElement.dataset.theme === 'dark'));
  await page.reload({ waitUntil: 'networkidle' });
  ok('theme setting survives reload', await page.evaluate(() => document.documentElement.dataset.theme === 'dark'));
  await page.getByRole('button', { name: 'About' }).click();
  ok('About displays version 1.2.0', await page.getByText('Version 1.2.0', { exact: true }).isVisible());

  await page.evaluate(() => { window.location.hash = 'dashboard'; });
  await page.getByRole('heading', { name: /Good .* QA/ }).waitFor();
  const responsiveChecks = [];
  for (const width of [1024, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
    responsiveChecks.push(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  }
  ok('laptop and tablet layouts fit their viewport', responsiveChecks.every(Boolean));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(true))));
  await page.locator('.app-footer .app-version').scrollIntoViewIfNeeded();
  const versionIndicatorMobile = await page.evaluate(() => {
    const indicator = document.querySelector('.app-footer .app-version');
    const rect = indicator?.getBoundingClientRect();
    const style = indicator ? getComputedStyle(indicator) : null;
    return {
      text: indicator?.textContent?.trim(),
      inViewport: !!rect && rect.left >= 0 && rect.right <= innerWidth && rect.top >= 0 && rect.bottom <= innerHeight,
      fontFamily: style?.fontFamily || '',
      fontSize: style?.fontSize,
      position: style?.position,
      pointerEvents: style?.pointerEvents,
      background: style?.backgroundColor,
      borderWidth: style?.borderWidth,
    };
  });
  ok('v1.2.0 corner indicator remains small, legible, and unobtrusive on mobile', versionIndicatorMobile.text === 'v1.2.0' && versionIndicatorMobile.inViewport && versionIndicatorMobile.fontFamily.includes('DM Sans Variable') && versionIndicatorMobile.fontSize === '10px' && versionIndicatorMobile.position === 'static' && versionIndicatorMobile.pointerEvents === 'none' && versionIndicatorMobile.background === 'rgba(0, 0, 0, 0)' && versionIndicatorMobile.borderWidth === '0px');
  await page.evaluate(() => window.scrollTo(0, 0));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  ok('mobile layout does not overflow viewport', !overflow);
  const mobileTableScrollable = await page.locator('.recent-panel .table-scroll').evaluate((element) => element.scrollWidth > element.clientWidth && getComputedStyle(element).overflowX === 'auto');
  ok('mobile sales table remains horizontally usable', mobileTableScrollable);
  await page.getByRole('button', { name: 'Open menu' }).click();
  ok('mobile navigation opens', await page.locator('.sidebar').evaluate((element) => element.classList.contains('mobile-open')));
  await page.getByRole('button', { name: 'Close menu' }).click();
  ok('mobile navigation closes', !(await page.locator('.sidebar').evaluate((element) => element.classList.contains('mobile-open'))));
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.locator('.sidebar').getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('heading', { name: 'Settings' }).waitFor();
  await page.getByRole('button', { name: 'Data management' }).click();
  await page.getByRole('button', { name: 'Import data' }).click();
  const importDialog = page.getByRole('dialog', { name: 'Import data' });
  await importDialog.waitFor();
  const modalTypography = await page.evaluate(() => ({
    modalHeading: [getComputedStyle(document.querySelector('.modal-header h2')).fontFamily, getComputedStyle(document.querySelector('.modal-header h2')).fontWeight],
    settingsNavWeight: getComputedStyle(document.querySelector('.settings-nav button')).fontWeight,
    formLabelWeight: getComputedStyle(document.querySelector('.import-type-row .field-label')).fontWeight,
    dropdownWeight: getComputedStyle(document.querySelector('.import-type-row .select-input')).fontWeight,
    actionWeight: getComputedStyle(document.querySelector('.import-file-label')).fontWeight,
  }));
  ok('modal, settings navigation, forms, and dropdowns use selected weights', modalTypography.modalHeading[0].includes('Plus Jakarta Sans Variable') && modalTypography.modalHeading[1] === '600' && modalTypography.settingsNavWeight === '500' && modalTypography.formLabelWeight === '500' && modalTypography.dropdownWeight === '500' && modalTypography.actionWeight === '600');
  const dialogBounds = await importDialog.boundingBox();
  ok('mobile import dialog fits within the viewport', !!dialogBounds && dialogBounds.x >= 0 && dialogBounds.y >= 0 && dialogBounds.x + dialogBounds.width <= 390 && dialogBounds.y + dialogBounds.height <= 844);
  await importDialog.getByRole('button', { name: 'Cancel' }).click();
  await page.evaluate(() => { window.location.hash = 'dashboard'; });
  await page.getByRole('heading', { name: /Good .* QA/ }).waitFor();

  await page.waitForFunction(async () => {
    if (!('caches' in window)) return false;
    const shellCache = await caches.open('restropos-shell-v1.2.0-fonts');
    const fontPaths = ['/fonts/dm-sans-latin-wght-normal.woff2', '/fonts/dm-sans-latin-ext-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2'];
    return (await Promise.all(fontPaths.map(async (path) => !!(await shellCache.match(path, { ignoreVary: true }))))).every(Boolean);
  }, null, { timeout: 10000 }).catch(() => undefined);
  const serviceWorker = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator) || !('caches' in window)) return { active: false, cachedFonts: false };
    const registration = await navigator.serviceWorker.ready;
    const shellCache = await caches.open('restropos-shell-v1.2.0-fonts');
    const fontPaths = ['/fonts/dm-sans-latin-wght-normal.woff2', '/fonts/dm-sans-latin-ext-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-wght-normal.woff2', '/fonts/plus-jakarta-sans-latin-ext-wght-normal.woff2'];
    const cached = await Promise.all(fontPaths.map(async (path) => !!(await shellCache.match(path, { ignoreVary: true }))));
    return { active: !!registration.active, cachedFonts: cached.every(Boolean) };
  });
  ok('production service worker registers', serviceWorker.active);
  ok('self-hosted font assets are precached for offline use', serviceWorker.cachedFonts);
  await page.reload({ waitUntil: 'networkidle' });
  const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  if (controlled) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.clearBrowserCache');
    await cdp.detach();
    await context.setOffline(true);
    try {
      await page.reload({ waitUntil: 'domcontentloaded' });
      ok('offline application shell reloads after first load', await page.getByRole('heading', { name: /Good .* QA/ }).isVisible());
      const offlineFonts = await page.evaluate(async () => {
        const loaded = await Promise.all([
          document.fonts.load('800 32px "Plus Jakarta Sans Variable"', 'RestroPOS'),
          document.fonts.load('400 14px "DM Sans Variable"', 'Offline text'),
          document.fonts.load('600 14px "DM Sans Variable"', 'Offline button'),
        ]);
        return loaded.every((faces) => faces.length > 0);
      });
      ok('self-hosted typography still loads with browser cache cleared and network offline', offlineFonts);
    } catch {
      ok('offline application shell reloads after first load', false);
      ok('self-hosted typography still loads with browser cache cleared and network offline', false);
    }
    await context.setOffline(false);
  } else {
    ok('offline application shell reloads after first load', false);
    ok('self-hosted typography still loads with browser cache cleared and network offline', false);
  }
  await page.close();
  await context.close();
  console.log(JSON.stringify({ checks, failures }, null, 2));
  if (failures.length) process.exitCode = 1;
} catch (error) {
  console.error('SMOKE TEST ERROR', error); console.log(JSON.stringify({ checks, failures }, null, 2));
  process.exitCode = 1;
} finally { await browser.close(); }
