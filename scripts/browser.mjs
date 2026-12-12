import { chromium } from 'playwright-core';
import fs from 'node:fs/promises';
import {spawn} from 'node:child_process';
import assert from 'node:assert/strict';
import {cases} from '../web/cases.js';
const executablePath = process.env.CHROMIUM || await (await import('@sparticuz/chromium')).default.executablePath();
const external = process.env.SITE_URL;
const server = external ? null : spawn('python3',['-u','-m','http.server','0','--bind','127.0.0.1','-d','web'],{stdio:['ignore','pipe','ignore']});
const root = external || await new Promise((resolve,reject)=>{
  server.once('error',reject);
  server.once('exit',code=>reject(Error('Server exited '+code)));
  server.stdout.on('data',d=>{const port=String(d).match(/port (\d+)/)?.[1];if(port)resolve('http://127.0.0.1:'+port+'/');});
});
let browser;
try {
  browser=await chromium.launch({executablePath, args:['--no-sandbox','--disable-dev-shm-usage']});
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.on('console',m=>{if(m.type()==='error')console.error(m.text());});
  page.on('pageerror',e=>console.error(e));
  await page.goto(new URL('parity.html',root).href);
  console.log('Chromium',browser.version(),await page.evaluate(()=>({isolated:crossOriginIsolated,jspi:typeof WebAssembly.Suspending})));
  await page.locator('#run').click();
  await page.waitForFunction(()=>document.body.dataset.finished,{},{timeout:600000});
  const result=await page.locator('#result').innerText();
  const status=await page.locator('#status').innerText();
  console.log(status+'\n'+result);
  assert.equal(status,`${cases.length}/${cases.length} matched native Lean`);
  assert(!result.includes('FAIL '));
  await page.goto(new URL('./',root).href);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Phone layout overflows');
  await page.selectOption('#example','program');
  await page.locator('#run').click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Lean exited'),{},{timeout:180000});
  assert.match(await page.locator('#result').innerText(),/^sum = 15/);
  await fs.mkdir(new URL('../test/',import.meta.url),{recursive:true});
  await fs.writeFile(new URL('../test/browser-result.json',import.meta.url),
    JSON.stringify({browser:browser.version(),status,result,playground:'sum = 15',viewport:390},null,2)+'\n');
} finally {await browser?.close(); server?.kill();}
