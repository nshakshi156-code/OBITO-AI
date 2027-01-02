// Windows laptop test. Run from backend with local Google ADC configured.
// Only disposable, randomly named test records are created. No test login route in the app.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {execFileSync, spawn} = require('node:child_process');
const {initializeApp, applicationDefault, deleteApp} = require('firebase-admin/app');
const {getAuth} = require('firebase-admin/auth');
const {getFirestore} = require('firebase-admin/firestore');
const dotenv = require('dotenv');
// gcloud may only be on PATH in the SDK shell.
for (const base of [process.env['ProgramFiles(x86)'], process.env.ProgramFiles, process.env.LOCALAPPDATA]) {
  if (!base) continue;
  const bin = path.join(base,'Google','Cloud SDK','google-cloud-sdk','bin');
  if (fs.existsSync(path.join(bin,'gcloud.cmd'))) {
    process.env.PATH = bin + path.delimiter + process.env.PATH;
    break;
  }
}
const root = path.resolve(__dirname, '../..');
const projectId = 'obito-ai--the-shinobi-academy';
const serviceAccountId = 'firebase-adminsdk-fbsvc@' + projectId + '.iam.gserviceaccount.com';
const url = 'http://127.0.0.1:8082';
let backend, api;
const failure = code => Object.assign(new Error(code),{code});
const uid = 'obito-demo-' + randomUUID();
const username = 'demo' + randomUUID().replaceAll('-', '').slice(0, 12);
const email = uid + '@example.invalid';
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'obito-demo-'));
const profile = path.join(temp, 'browser');
let stage, browser, expo, admin, signer, created = false;
const step = name => { stage = name; console.log('Testing ' + name); };
function check(value) { if (!value) throw new Error('CHECK_FAILED'); }
async function waitForExpo() {
  for (let i = 0; i < 90; i++) {
    if (expo.exitCode !== null) throw new Error('EXPO_EXIT');
    const response = await fetch(url + '/status', {signal: AbortSignal.timeout(1500)}).catch(() => null);
    if (response && (await response.text()).includes('packager-status:running')) return;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
  throw new Error('EXPO_TIMEOUT');
}
async function onboarding(page) {
  const click = async label => {
    step('onboarding / ' + label);
    await page.getByText(label, {exact:true}).last().click({timeout:15000});
  };
  await page.getByPlaceholder('Enter your full name').fill('Demo Student');
  await page.getByPlaceholder('3-20 letters, numbers, underscores').fill(username);
  await page.getByPlaceholder('e.g. Shinobi Public School').fill('Demo School');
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
// Start the same Express app in an isolated process. The OS assigns a free loopback
// port, so a stopped dev server or an IPv6-only localhost cannot break the probe.
async function startTestApi() {
  const child = [
    "require('tsx/cjs');",
    "const { createApp } = require('./src/app.ts');",
    "const server = createApp().listen(0, '127.0.0.1', () => process.send(server.address().port));",
    "process.once('disconnect', () => process.exit(0));",
  ].join('\n');
  backend = spawn(process.execPath, ['-e',child], {
    cwd:path.join(root,'backend'),
    env:{...process.env,FIREBASE_USE_ADC:'true',FIREBASE_PROJECT_ID:projectId,CORS_ORIGIN:url},
    stdio:['ignore','ignore','ignore','ipc'],
  });
  const port = await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(failure('API_START_TIMEOUT')),45000);
    backend.once('error',err=>{clearTimeout(timer);reject(err);});
    backend.once('exit',()=>{clearTimeout(timer);reject(failure('API_START_FAILED'));});
    backend.once('message',value=>{
      clearTimeout(timer);
      if(Number.isInteger(value) && value>0 && value<=65535) resolve(value);
      else reject(failure('API_PORT_INVALID'));
    });
  });
  api='http://127.0.0.1:'+port+'/api';
  step('API health');
  const response=await fetch(api+'/health',{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!response.ok) throw failure('HEALTH_HTTP_'+response.status);
  const health=await response.json();
  if(health?.service!=='obito-ai-auth') throw failure('WRONG_SERVICE');
  if(health.firebase?.projectId!==projectId) throw failure('API_PROJECT_MISMATCH');
  if(!health.firebase.adapterReady) throw failure('ADMIN_NOT_READY');
  console.log('PASS isolated backend health');
}

async function run() {
  step('client Firebase project');
  check(!process.env.FIREBASE_AUTH_EMULATOR_HOST && !process.env.FIRESTORE_EMULATOR_HOST);
  const env = dotenv.parse(fs.readFileSync(path.join(root,'.env')));
  if(env.EXPO_PUBLIC_FIREBASE_PROJECT_ID !== projectId) throw failure('CLIENT_PROJECT_MISMATCH');
  if(!env.EXPO_PUBLIC_FIREBASE_API_KEY) throw failure('CLIENT_CONFIG_MISSING');
  step('isolated Express startup');
  await startTestApi();
  const config = {projectId, apiKey:env.EXPO_PUBLIC_FIREBASE_API_KEY, appId:env.EXPO_PUBLIC_FIREBASE_APP_ID,
    authDomain:env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN};
  step('local browser tools');
  const lib = process.env.PATH.split(path.delimiter).filter(d=>path.basename(d)==='.bin').map(d=>path.resolve(d,'..','playwright-core'))
    .find(d=>fs.existsSync(path.join(d,'package.json')));
  if(!lib) throw failure('PLAYWRIGHT_NOT_FOUND');
  const {chromium} = require(lib);
  step('Firebase browser bundle');
  const esbuild = require(require.resolve('esbuild',{paths:[path.dirname(require.resolve('tsx'))]}));
  const bundle = esbuild.buildSync({write:false, bundle:true, format:'iife', platform:'browser',
    stdin:{resolveDir:root, contents:[
      "import {initializeApp} from 'firebase/app';",
      "import {getAuth,setPersistence,browserLocalPersistence,signInWithCustomToken} from 'firebase/auth';",
      "window.startDemo=async ({config,token})=>{const auth=getAuth(initializeApp(config));",
      "await setPersistence(auth,browserLocalPersistence);",
      "return (await signInWithCustomToken(auth,token)).user.uid;};"
    ].join('\n')}}).outputFiles[0].text;
  const launch = () => chromium.launchPersistentContext(profile, {
    channel:'chrome',headless:false,viewport:{width:430,height:890},
  });
  step('Chrome launch');
  browser = await launch();
  step('Expo web startup on port 8082');
  const net = require('node:net');
  await new Promise((resolve,reject)=>{
    const port = net.createServer();
    port.once('error',reject);
    port.listen(8082,()=>port.close(resolve));
  });
  expo = spawn(process.execPath,[path.join(root,'node_modules','expo','bin','cli'),'start','--web','--localhost','--port','8082'],
    {cwd:root,env:{...process.env,CI:'1',EXPO_PUBLIC_API_URL:api,EXPO_PUBLIC_FIREBASE_PROJECT_ID:projectId},stdio:'ignore'});
  await waitForExpo();
  const page = await browser.newPage();
  page.setDefaultTimeout(40000);
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:120000});
  await page.getByText(/continue with google/i).waitFor({timeout:180000});
  console.log('PASS app sign-in screen');
  step('Firebase custom sign-in authorization');
  admin = initializeApp({projectId,credential:applicationDefault()},'demo-admin');
  // Use the signed-in operator for IAM signing, ADC for Firebase API calls.
  signer = initializeApp({projectId,serviceAccountId,credential:{async getAccessToken(){
    const access_token = execFileSync('cmd.exe',['/d','/c','gcloud auth print-access-token'],
      {encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:30000}).trim();
    return {access_token,expires_in:300};
  }}},'demo-signer');
  const token = await getAuth(signer).createCustomToken(uid);
  const db = getFirestore(admin);
  const ref = db.collection('users').doc(uid);
  check(!(await ref.get()).exists && !(await db.collection('usernames').doc(username).get()).exists);
  step('temporary synthetic Firebase student');
  await getAuth(admin).createUser({uid,email,emailVerified:true,displayName:'Demo Student'});
  created = true;
  console.log('PASS temporary Firebase user created');
  // A blank intercepted document in this isolated browser only. Never put a token in a URL.
  const entry = url + '/__demo_' + randomUUID();
  await page.route(entry,route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Demo sign-in</title>'}));
  await page.goto(entry);
  check(page.url() === entry && await page.title() === 'Demo sign-in');
  await page.addScriptTag({content:bundle});
  check(await page.evaluate(args=>window.startDemo(args),{config,token}) === uid);
  console.log('PASS Firebase sign-in');
  step('first visit to onboarding');
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForURL(/\/onboarding\/?$/);
  let posted = false;
  page.on('response',r=>{
    if (r.url() === api+'/profile/onboarding' && r.request().method()==='POST') {
      posted = r.ok();
      console.log('Profile POST status', r.status());
    }
  });
  await onboarding(page);
  step('profile save');
  await page.waitForURL(/\/(welcome|dashboard)\/?$/, {timeout:55000});
  const doc = (await ref.get()).data();
  check(posted && doc?.uid===uid && doc.onboardingCompleted===true && doc.fullName==='Demo Student' &&
    doc.normalizedUsername===username && doc.classGrade==='Grade 9' && doc.educationBoard==='CBSE' &&
    doc.favouriteSubjects?.includes('Mathematics'));
  console.log('PASS onboarding API and Firestore profile');
  await browser.close();
  step('reopen without entering credentials');
  browser = await launch();
  const again = await browser.newPage();
  await again.goto(url,{waitUntil:'domcontentloaded'});
  await again.waitForURL(/\/dashboard\/?$/, {timeout:60000});
  await again.getByText(/Daily Missions|Featured Learning Modules|Learn\s+•\s+Train\s+•\s+Evolve/i).first().waitFor();
  console.log('PASS automatic dashboard after browser restart');
}
async function cleanup(){
  if(browser) await browser.close().catch(()=>{});
  if(expo?.pid && expo.exitCode===null) expo.kill();
  if(backend?.pid && backend.exitCode===null) backend.kill();
  if(created){
    const db=getFirestore(admin);
    const results = await Promise.allSettled([
      getAuth(admin).deleteUser(uid),
      ...[db.collection('users').doc(uid), db.collection('usernames').doc(username)].map(async ref=>{
        const snap=await ref.get();
        if(!snap.exists) return;
        check(snap.get('uid')===uid);
        await ref.delete({lastUpdateTime:snap.updateTime});
      }),
    ]);
    if(results.some(r=>r.status==='rejected')) {
      console.error('Cleanup incomplete. Review synthetic UID:',uid,'username:',username);
      process.exitCode=1;
    } else console.log('PASS temporary Auth, profile and username cleanup');
  }
  for(const app of [admin,signer]) if(app) await deleteApp(app);
  fs.rmSync(temp,{recursive:true,force:true,maxRetries:4});
}
run().catch(error=>{
  const code=String(error?.cause?.code||error?.code||error?.name||'unknown');
  console.error('FAIL',stage,/^[a-zA-Z0-9_/-]{1,56}$/.test(code)?code:'unknown');
  process.exitCode=1;
}).finally(cleanup).catch(()=>{console.error('Cleanup failed');process.exitCode=1;});
