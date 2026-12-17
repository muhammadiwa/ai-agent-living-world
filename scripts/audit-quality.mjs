// Audit kualitas: shortcut / fokus cari + screenshot semua/taman/L1.
import puppeteer from 'puppeteer';
import { resolve } from 'node:path';
const browser = await puppeteer.launch({ headless:true, protocolTimeout:600000,
 args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const page = await browser.newPage();
const errors=[]; page.on('pageerror',e=>errors.push(e.message));
await page.setViewport({width:1600,height:1000});
await page.goto('file://'+resolve('dist/index.html'),{waitUntil:'domcontentloaded'});
await page.waitForFunction('window.__ready===true',{timeout:90000});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
await page.evaluate(()=>{window.__setTimeMode('siang',true); window.__setView('semua',true);});
await wait(2500);
await page.screenshot({path:'docs/screenshots/67-quality-semua.png'});
await page.keyboard.press('/'); await wait(600);
console.log('slash', await page.evaluate(()=>({tugas:!!document.querySelector('#sheet-tugas.open'),focused:document.activeElement?.id})));
await page.keyboard.press('Escape'); await wait(400);
await page.evaluate(()=>window.__setView('taman',true)); await wait(2500);
await page.screenshot({path:'docs/screenshots/67-quality-taman.png'});
await page.evaluate(()=>{window.livingWorld.setAgentStatus('research','working','audit kualitas');window.__setView('l1',true);});
await wait(2500);
await page.screenshot({path:'docs/screenshots/67-quality-l1.png'});
console.log('errors',errors);
process.exit(errors.length ? 1 : 0);
await browser.close();
