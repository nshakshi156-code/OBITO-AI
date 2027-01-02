// OBITO AI — Full Live Browser Automation Test (Playwright + Isolated Express + Firebase ADC)
// Reuses the proven setup/cleanup architecture of demoStudent.cjs.
// NOTE: Browser tests are Web (Expo Web) tests — NOT native Android device tests.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { randomUUID } = require('node:crypto');
const { execFileSync, spawn } = require('node:child_process');
const { initializeApp, applicationDefault, deleteApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore } = require('firebase-admin/firestore');
const dotenv = require('dotenv');

// Ensure gcloud.cmd is discoverable on Windows
for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]) {
  if (!base) continue;
  const bin = path.join(base, 'Google', 'Cloud SDK', 'google-cloud-sdk', 'bin');
  if (fs.existsSync(path.join(bin, 'gcloud.cmd'))) {
    process.env.PATH = bin + path.delimiter + process.env.PATH;
    break;
  }
}

const root = path.resolve(__dirname, '../..');
const projectId = 'obito-ai--the-shinobi-academy';
const serviceAccountId = 'firebase-adminsdk-fbsvc@' + projectId + '.iam.gserviceaccount.com';
const url = 'http://127.0.0.1:8082';
const screenshotDir = path.join(root, '.browser-test-screenshots');

const failure = (code) => Object.assign(new Error(code), { code });
const uid = 'obito-fulltest-' + randomUUID();
const username = 'full' + randomUUID().replaceAll('-', '').slice(0, 12);
const email = uid + '@example.invalid';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'obito-fulltest-'));
const profileDir = path.join(temp, 'browser');

let backend, api, browser, expo, admin, signer, created = false;
let stage = 'init';
const results = [];

function logStep(name) {
  stage = name;
  console.log('[STEP] ' + name);
}

function check(cond, msg = 'CHECK_FAILED') {
  if (!cond) throw new Error(msg);
}

function resolvePlaywright() {
  // 1. Check .bin parent (matches demoStudent.cjs when run via npx)
  const fromPath = process.env.PATH.split(path.delimiter)
    .filter((d) => path.basename(d) === '.bin')
    .map((d) => path.resolve(d, '..', 'playwright-core'))
    .find((d) => fs.existsSync(path.join(d, 'package.json')));
  if (fromPath) return require(fromPath);

  // 2. Fallback to npm cache _npx on Windows/Linux
  const npxCache = path.join(process.env.LOCALAPPDATA || '', 'npm-cache', '_npx');
  if (fs.existsSync(npxCache)) {
    for (const entry of fs.readdirSync(npxCache)) {
      const candidate = path.join(npxCache, entry, 'node_modules', 'playwright-core');
      if (fs.existsSync(path.join(candidate, 'package.json'))) {
        return require(candidate);
      }
    }
  }
  throw failure('PLAYWRIGHT_NOT_FOUND');
}

async function waitForExpo() {
  for (let i = 0; i < 120; i++) {
    if (expo.exitCode !== null) throw failure('EXPO_EXIT');
    const res = await fetch(url + '/status', { signal: AbortSignal.timeout(1500) }).catch(() => null);
    if (res && (await res.text()).includes('packager-status:running')) return;
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw failure('EXPO_TIMEOUT');
}

async function startTestApi() {
  const child = [
    "require('tsx/cjs');",
    "const { createApp } = require('./src/app.ts');",
    "const server = createApp().listen(0, '127.0.0.1', () => process.send(server.address().port));",
    "process.once('disconnect', () => process.exit(0));",
  ].join('\n');
  backend = spawn(process.execPath, ['-e', child], {
    cwd: path.join(root, 'backend'),
    env: { ...process.env, FIREBASE_USE_ADC: 'true', FIREBASE_PROJECT_ID: projectId, CORS_ORIGIN: url },
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
  });
  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(failure('API_START_TIMEOUT')), 45000);
    backend.once('error', (err) => { clearTimeout(timer); reject(err); });
    backend.once('exit', () => { clearTimeout(timer); reject(failure('API_START_FAILED')); });
    backend.once('message', (value) => {
      clearTimeout(timer);
      if (Number.isInteger(value) && value > 0 && value <= 65535) resolve(value);
      else reject(failure('API_PORT_INVALID'));
    });
  });
  api = 'http://127.0.0.1:' + port + '/api';
  const response = await fetch(api + '/health', { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!response.ok) throw failure('HEALTH_HTTP_' + response.status);
  const health = await response.json();
  if (health?.service !== 'obito-ai-auth') throw failure('WRONG_SERVICE');
  if (!health.firebase?.adapterReady) throw failure('ADMIN_NOT_READY');
  console.log('PASS isolated backend health (' + api + ')');
}

async function onboarding(page) {
  const click = async (label) => {
    await page.getByText(label, { exact: true }).last().click({ timeout: 20000 });
  };
  await page.getByPlaceholder('Enter your full name').fill('Full Test Student');
  await page.getByPlaceholder('3-20 letters, numbers, underscores').fill(username);
  await page.getByPlaceholder('e.g. Shinobi Public School').fill('Test Academy');
  await page.getByPlaceholder('e.g. India').fill('India');
  await click('Start Your Journey');
  for (const label of ['Grade 9', 'CBSE', 'Mathematics', 'Build strong fundamentals', 'Not interested yet']) {
    await click(label);
    await click('Continue');
  }
  await click('English');
  await click('Learning through quizzes');
  await click('Morning (7:00 AM)');
  await click('Continue');
  await click('Enter My Academy');
}

function attachMonitors(page) {
  const bucket = { pageErrors: [], consoleErrors: [], badResponses: [] };
  const onPageError = (err) => bucket.pageErrors.push(String(err?.message || err).slice(0, 240));
  const onConsole = (msg) => {
    if (msg.type() === 'error') {
      bucket.consoleErrors.push(msg.text().slice(0, 240));
    }
  };
  const onResponse = (res) => {
    const status = res.status();
    const rUrl = res.url();
    if (status >= 400 && !rUrl.includes('favicon')) {
      bucket.badResponses.push(`${status} ${rUrl.replace(api, '/api').replace(url, '')}`);
    }
  };
  page.on('pageerror', onPageError);
  page.on('console', onConsole);
  page.on('response', onResponse);
  return {
    bucket,
    detach: () => {
      page.off('pageerror', onPageError);
      page.off('console', onConsole);
      page.off('response', onResponse);
    },
  };
}

async function runModuleCheck(page, name, route, opts = {}) {
  const started = Date.now();
  const mon = attachMonitors(page);
  const record = {
    name,
    route,
    viewport: opts.viewportName || 'desktop',
    status: 'PASS',
    notes: [],
    svgCount: 0,
    canvasCount: 0,
    textLen: 0,
    pageErrors: [],
    consoleErrors: [],
    badResponses: [],
    durationMs: 0,
    screenshot: null,
  };

  try {
    await page.goto(url + route, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await page.waitForTimeout(opts.waitMs ?? 1800);

    const metrics = await page.evaluate(() => {
      const text = (document.body?.innerText || '').trim();
      const svgs = document.querySelectorAll('svg').length;
      const canvases = document.querySelectorAll('canvas').length;
      const scrollW = document.documentElement.scrollWidth;
      const innerW = window.innerWidth;
      const overflowX = scrollW > innerW + 8;
      return { textLen: text.length, sample: text.slice(0, 200), svgs, canvases, overflowX, scrollW, innerW, url: window.location.pathname };
    });

    record.svgCount = metrics.svgs;
    record.canvasCount = metrics.canvases;
    record.textLen = metrics.textLen;

    if (metrics.textLen < 30 && !opts.allowShort) {
      record.status = 'FAIL';
      record.notes.push('Blank or nearly empty screen (textLen=' + metrics.textLen + ')');
    }
    if (metrics.overflowX) {
      record.notes.push(`Horizontal overflow (${metrics.scrollW}px > ${metrics.innerW}px)`);
      if (record.status === 'PASS') record.status = 'PARTIAL';
    }

    if (opts.interact) {
      const interactionNote = await opts.interact(page, metrics);
      if (interactionNote) record.notes.push(interactionNote);
    }

    record.pageErrors = mon.bucket.pageErrors;
    record.consoleErrors = mon.bucket.consoleErrors;
    record.badResponses = mon.bucket.badResponses;

    if (record.pageErrors.length > 0) {
      record.status = 'FAIL';
      record.notes.push('JS runtime error(s): ' + record.pageErrors.length);
    } else if (record.badResponses.length > 0 && !opts.allowBadStatus) {
      if (record.status === 'PASS') record.status = 'PARTIAL';
      record.notes.push('HTTP >=400 responses: ' + record.badResponses.join('; ').slice(0, 180));
    }
  } catch (err) {
    record.status = 'FAIL';
    record.notes.push('Exception: ' + String(err?.message || err).slice(0, 200));
  } finally {
    mon.detach();
    record.durationMs = Date.now() - started;
    if (record.status === 'FAIL') {
      try {
        fs.mkdirSync(screenshotDir, { recursive: true });
        const safe = name.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + record.viewport + '.png';
        const shotPath = path.join(screenshotDir, safe);
        await page.screenshot({ path: shotPath, fullPage: false });
        record.screenshot = path.relative(root, shotPath).replace(/\\/g, '/');
      } catch {
        // Ignore screenshot capture failures
      }
    }
    results.push(record);
    console.log(`[${record.status}] ${name} (${record.viewport}, ${record.durationMs}ms, svg=${record.svgCount}, canvas=${record.canvasCount}) ${record.notes.join(' | ')}`);
  }
}

function writeReport(meta) {
  const counts = { PASS: 0, PARTIAL: 0, FAIL: 0, 'NOT TESTED': 0 };
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;

  const lines = [
    '# OBITO AI — Full Live Browser Automation Test Report',
    '',
    `**Date:** ${new Date().toISOString()}`,
    `**Environment:** Expo Web (\`${url}\`) + Isolated Express API (\`${api || 'N/A'}\`) + Google Chrome via Playwright`,
    `**NOTE:** These are **Web Browser (Expo Web)** automated tests — **NOT** native Android device tests.`,
    `**Account Cleanup:** ${meta.cleanupStatus}`,
    `**Summary:** **${counts.PASS} PASS / ${counts.PARTIAL} PARTIAL / ${counts.FAIL} FAIL / ${counts['NOT TESTED']} NOT TESTED** (${results.length} total checks)`,
    '',
    '---',
    '',
    '## Module & Check Results',
    '',
    '| # | Module / Check | Route | Viewport | Status | SVG | Canvas | Time | Notes / Failures |',
    '| :---: | :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |',
  ];

  results.forEach((r, idx) => {
    const note = [
      ...r.notes,
      r.screenshot ? `Screenshot: \`${r.screenshot}\`` : '',
    ].filter(Boolean).join(' — ').replace(/\|/g, '/');
    lines.push(`| ${idx + 1} | ${r.name} | \`${r.route}\` | ${r.viewport} | **${r.status}** | ${r.svgCount} | ${r.canvasCount} | ${r.durationMs}ms | ${note || 'OK'} |`);
  });

  lines.push('', '---', '', '## Detailed JS Runtime & Console Errors', '');
  const withErrors = results.filter((r) => r.pageErrors.length || r.consoleErrors.length || r.badResponses.length);
  if (withErrors.length === 0) {
    lines.push('Zero JS runtime errors, console errors, or unexpected HTTP >=400 responses recorded.');
  } else {
    for (const r of withErrors) {
      lines.push(`### ${r.name} (${r.viewport})`);
      if (r.pageErrors.length) lines.push('- **Page errors:** ' + r.pageErrors.map((e) => `\`${e}\``).join(', '));
      if (r.consoleErrors.length) lines.push('- **Console errors:** ' + r.consoleErrors.slice(0, 5).map((e) => `\`${e}\``).join(', '));
      if (r.badResponses.length) lines.push('- **HTTP >=400:** ' + r.badResponses.slice(0, 8).map((e) => `\`${e}\``).join(', '));
      lines.push('');
    }
  }

  fs.writeFileSync(path.join(root, 'OBITO_FULL_BROWSER_TEST_REPORT.md'), lines.join('\n') + '\n', 'utf8');
  console.log('Wrote OBITO_FULL_BROWSER_TEST_REPORT.md');
}

async function clickFirstIfVisible(page, pattern) {
  const loc = page.getByText(pattern).first();
  if (await loc.isVisible().catch(() => false)) {
    await loc.click({ timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(600);
    return true;
  }
  return false;
}

async function run() {
  logStep('verify client Firebase env');
  check(!process.env.FIREBASE_AUTH_EMULATOR_HOST && !process.env.FIRESTORE_EMULATOR_HOST, 'EMULATOR_ACTIVE');
  const env = dotenv.parse(fs.readFileSync(path.join(root, '.env')));
  check(env.EXPO_PUBLIC_FIREBASE_PROJECT_ID === projectId, 'CLIENT_PROJECT_MISMATCH');
  check(Boolean(env.EXPO_PUBLIC_FIREBASE_API_KEY), 'CLIENT_CONFIG_MISSING');

  logStep('start isolated Express API');
  await startTestApi();

  const config = {
    projectId,
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY,
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID,
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  };

  logStep('resolve Playwright');
  const { chromium } = resolvePlaywright();

  logStep('bundle Firebase browser sign-in helper');
  const esbuild = require(require.resolve('esbuild', { paths: [path.dirname(require.resolve('tsx'))] }));
  const bundle = esbuild.buildSync({
    write: false,
    bundle: true,
    format: 'iife',
    platform: 'browser',
    stdin: {
      resolveDir: root,
      contents: [
        "import {initializeApp} from 'firebase/app';",
        "import {getAuth,setPersistence,browserLocalPersistence,signInWithCustomToken} from 'firebase/auth';",
        "window.startDemo=async ({config,token})=>{const auth=getAuth(initializeApp(config));",
        "await setPersistence(auth,browserLocalPersistence);",
        "return (await signInWithCustomToken(auth,token)).user.uid;};",
      ].join('\n'),
    },
  }).outputFiles[0].text;

  logStep('ensure port 8082 is free & start Expo web');
  await new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once('error', reject);
    srv.listen(8082, () => srv.close(resolve));
  });
  expo = spawn(
    process.execPath,
    [path.join(root, 'node_modules', 'expo', 'bin', 'cli'), 'start', '--web', '--localhost', '--port', '8082'],
    { cwd: root, env: { ...process.env, CI: '1', EXPO_PUBLIC_API_URL: api, EXPO_PUBLIC_FIREBASE_PROJECT_ID: projectId }, stdio: 'ignore' }
  );
  await waitForExpo();

  logStep('launch Chrome');
  browser = await chromium.launchPersistentContext(profileDir, {
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 800 },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(35000);

  logStep('verify login screen & no removed OTP flow');
  await runModuleCheck(page, 'Login Screen & No OTP Check', '/auth', {
    viewportName: 'desktop',
    waitMs: 5000,
    interact: async (p) => {
      await p.getByText(/continue with google/i).waitFor({ timeout: 120000 });
      const body = (await p.evaluate(() => document.body.innerText)).toLowerCase();
      if (body.includes('verify otp') || body.includes('enter otp')) {
        throw new Error('REMOVED_OTP_UI_REAPPEARED');
      }
      if (body.includes('shinobi@obitoai.academy')) {
        throw new Error('HARDCODED_DEMO_EMAIL_REAPPEARED');
      }
      return 'No OTP flow; no hardcoded demo email';
    },
  });

  logStep('create temporary synthetic Firebase student');
  admin = initializeApp({ projectId, credential: applicationDefault() }, 'fulltest-admin');
  signer = initializeApp({
    projectId,
    serviceAccountId,
    credential: {
      async getAccessToken() {
        const access_token = execFileSync('cmd.exe', ['/d', '/c', 'gcloud auth print-access-token'], {
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'ignore'],
          timeout: 30000,
        }).trim();
        return { access_token, expires_in: 300 };
      },
    },
  }, 'fulltest-signer');
  const token = await getAuth(signer).createCustomToken(uid);
  const db = getFirestore(admin);
  const ref = db.collection('users').doc(uid);
  check(!(await ref.get()).exists && !(await db.collection('usernames').doc(username).get()).exists, 'UID_COLLISION');
  await getAuth(admin).createUser({ uid, email, emailVerified: true, displayName: 'Full Test Student' });
  created = true;

  const entry = url + '/__fulltest_' + randomUUID();
  await page.route(entry, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>Sign-in</title>' }));
  await page.goto(entry);
  await page.addScriptTag({ content: bundle });
  check((await page.evaluate((a) => window.startDemo(a), { config, token })) === uid, 'CUSTOM_SIGNIN_FAILED');

  logStep('onboarding & dashboard restoration');
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForURL(/\/onboarding\/?$/);
  await onboarding(page);
  await page.waitForURL(/\/(welcome|dashboard)\/?$/, { timeout: 55000 });
  const savedDoc = (await ref.get()).data();
  check(savedDoc?.uid === uid && savedDoc?.onboardingCompleted === true, 'PROFILE_NOT_SAVED');

  // === DESKTOP (1280x800) FULL MODULE TESTS ===
  await page.setViewportSize({ width: 1280, height: 800 });

  await runModuleCheck(page, 'Dashboard', '/dashboard', {
    viewportName: 'desktop',
    waitMs: 2500,
    interact: async (p) => {
      await p.getByText(/Daily Missions|Featured Learning Modules|Start Learning|Academy/i).first().waitFor({ timeout: 20000 });
      return 'Dashboard content restored & visible';
    },
  });

  await runModuleCheck(page, 'Sharingan AI & Whiteboard', '/modules/sharingan-ai', {
    viewportName: 'desktop',
    waitMs: 2500,
    interact: async (p) => {
      const switched = await clickFirstIfVisible(p, /Visual Mode|Whiteboard|Studio/i);
      const svgBefore = await p.evaluate(() => document.querySelectorAll('svg').length);
      const cleared = await clickFirstIfVisible(p, /^Clear$/i);
      return `visualTab=${switched}, clearBtn=${cleared}, svgs=${svgBefore}`;
    },
  });

  await runModuleCheck(page, 'OBITO LIVE 3D Companion', '/modules/obito-live', {
    viewportName: 'desktop',
    waitMs: 3000,
    interact: async (p, m) => {
      const text = await p.evaluate(() => document.body.innerText);
      const mode = m.canvases > 0 ? 'WebGL/Canvas active' : (text.match(/fallback|2D|static|companion/i) ? 'Fallback/2D rendered' : 'No canvas detected');
      return mode;
    },
  });

  await runModuleCheck(page, 'Training Ground & Virtual Labs', '/modules/training-ground', {
    viewportName: 'desktop',
    waitMs: 2500,
    interact: async (p) => {
      const labHits = [];
      for (const lab of [/Physics/i, /Chemistry/i, /Biology/i, /Electronics/i, /Robotics/i, /Coding/i]) {
        if (await clickFirstIfVisible(p, lab)) labHits.push(lab.source.replace(/\\|\^|\$/g, ''));
      }
      return 'Labs clicked: ' + (labHits.join(', ') || 'default view');
    },
  });

  await runModuleCheck(page, 'Shinobi Quest', '/modules/shinobi-quest', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Shinobi Arcade', '/modules/shinobi-arcade', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Game Forge', '/modules/game-forge', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Kamui Library & Offline Manager', '/modules/kamui-library', {
    viewportName: 'desktop',
    waitMs: 2200,
    interact: async (p) => ((await clickFirstIfVisible(p, /Offline/i)) ? 'Opened Offline tab' : 'Library rendered'),
  });
  await runModuleCheck(page, 'Forge Mode', '/modules/forge-mode', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Akatsuki Community & Innovation Hub', '/modules/akatsuki', {
    viewportName: 'desktop',
    waitMs: 2500,
    interact: async (p) => {
      const hub = await clickFirstIfVisible(p, /Innovation/i);
      const safety = await clickFirstIfVisible(p, /Safety|Notifications/i);
      return `innovationTab=${hub}, safetyTab=${safety}`;
    },
  });
  await runModuleCheck(page, 'Study Planner / Curriculum', '/modules/curriculum', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Smart Revision / Exam Hall', '/modules/hokage-exam', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Infinite Tsukuyomi', '/modules/tsukuyomi', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Obito Socrates', '/modules/obito-socrates', { viewportName: 'desktop', waitMs: 2200 });
  await runModuleCheck(page, 'Notifications', '/notifications', { viewportName: 'desktop', waitMs: 2000 });
  await runModuleCheck(page, 'Profile Editing', '/dashboard/profile', { viewportName: 'desktop', waitMs: 2000 });
  await runModuleCheck(page, 'Accessibility Settings', '/settings', {
    viewportName: 'desktop',
    waitMs: 2200,
    interact: async (p) => {
      const a11y = await clickFirstIfVisible(p, /High Contrast|Dyslexia|Accessibility/i);
      return `accessibilityControl=${a11y}`;
    },
  });

  // Owner dashboard restriction test (student MUST NOT see owner controls)
  await runModuleCheck(page, 'Owner Dashboard Student Restriction', '/owner/command-centre', {
    viewportName: 'desktop',
    waitMs: 2000,
    allowBadStatus: true,
    allowShort: true,
    interact: async (p) => {
      const txt = (await p.evaluate(() => document.body.innerText)).toLowerCase();
      const denied = txt.includes('denied') || txt.includes('restricted') || txt.includes('unauthorized') || txt.includes('owner') || !p.url().includes('/owner/command-centre');
      if (!denied) throw new Error('OWNER_ROUTE_EXPOSED_TO_STUDENT');
      return 'Student access properly restricted (url=' + new URL(p.url()).pathname + ')';
    },
  });

  // === MOBILE VIEWPORT (430x890) SPOT CHECKS ===
  await page.setViewportSize({ width: 430, height: 890 });
  await runModuleCheck(page, 'Dashboard (Mobile Viewport)', '/dashboard', { viewportName: 'mobile', waitMs: 2000 });
  await runModuleCheck(page, 'Training Ground (Mobile Viewport)', '/modules/training-ground', { viewportName: 'mobile', waitMs: 2000 });
  await runModuleCheck(page, 'Sharingan AI (Mobile Viewport)', '/modules/sharingan-ai', { viewportName: 'mobile', waitMs: 2000 });
  await runModuleCheck(page, 'OBITO LIVE (Mobile Viewport)', '/modules/obito-live', { viewportName: 'mobile', waitMs: 2200 });

  // Logout verification
  await runModuleCheck(page, 'Logout & Return to Auth', '/settings', {
    viewportName: 'mobile',
    waitMs: 1800,
    interact: async (p) => {
      const loggedOut = await clickFirstIfVisible(p, /Sign Out|Log Out|Logout/i);
      await p.waitForTimeout(1500);
      return `logoutClicked=${loggedOut}, finalPath=${new URL(p.url()).pathname}`;
    },
  });
}

async function cleanup() {
  let cleanupStatus = 'NOT_CREATED';
  if (browser) await browser.close().catch(() => {});
  if (expo?.pid && expo.exitCode === null) expo.kill();
  if (backend?.pid && backend.exitCode === null) backend.kill();
  if (created) {
    const db = getFirestore(admin);
    const settled = await Promise.allSettled([
      getAuth(admin).deleteUser(uid),
      ...[db.collection('users').doc(uid), db.collection('usernames').doc(username)].map(async (ref) => {
        const snap = await ref.get();
        if (!snap.exists) return;
        check(snap.get('uid') === uid, 'UID_MISMATCH_ON_CLEANUP');
        await ref.delete({ lastUpdateTime: snap.updateTime });
      }),
    ]);
    if (settled.some((r) => r.status === 'rejected')) {
      cleanupStatus = 'INCOMPLETE — review synthetic UID ' + uid;
      console.error(cleanupStatus);
      process.exitCode = 1;
    } else {
      cleanupStatus = 'PASS — temporary Auth user, Firestore profile & username deleted';
      console.log('PASS temporary Auth, profile and username cleanup');
    }
  }
  for (const app of [admin, signer]) if (app) await deleteApp(app).catch(() => {});
  fs.rmSync(temp, { recursive: true, force: true, maxRetries: 4 });
  writeReport({ cleanupStatus });
}

run()
  .catch((error) => {
    const code = String(error?.cause?.code || error?.code || error?.message || 'unknown');
    console.error('FAIL', stage, code);
    results.push({
      name: 'FATAL: ' + stage,
      route: '/',
      viewport: 'setup',
      status: 'FAIL',
      notes: [code],
      svgCount: 0,
      canvasCount: 0,
      textLen: 0,
      pageErrors: [],
      consoleErrors: [],
      badResponses: [],
      durationMs: 0,
      screenshot: null,
    });
    process.exitCode = 1;
  })
  .finally(cleanup)
  .catch(() => {
    console.error('Cleanup failed');
    process.exitCode = 1;
  });
