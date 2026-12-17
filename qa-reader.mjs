import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const repo=process.env.GITHUB_REPOSITORY.split('/')[1];
const coding=repo==='mr-blog';
const prefix='/'+repo+'/';
const server=createServer((req,res)=>{
  const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const file='dist/'+p.slice(prefix.length)+(p.endsWith('/')?'index.html':'');
  if(!p.startsWith(prefix)||file.includes('..')||!existsSync(file)){res.writeHead(404);res.end();return}
  res.setHeader('Content-Type',({js:'text/javascript',css:'text/css',html:'text/html;charset=utf-8',svg:'image/svg+xml',json:'application/json',woff2:'font/woff2',webp:'image/webp'})[file.split('.').pop()]||'application/octet-stream');
  res.end(readFileSync(file));
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+prefix;
mkdirSync('captures',{recursive:true});
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome']).toString().trim()});
try{
for (let [width,height] of [[1440,960],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:width<500,hasTouch:width<500,locale:'zh-TW'});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.log('PageError',e.message)});
  page.setDefaultTimeout(7000);
  await page.route('**/*',r=>r.request().url().startsWith(base)?r.continue():r.abort());
  async function snap(name){
    await page.evaluate(()=>document.fonts.ready);
    const shot=await page.screenshot({animations:'disabled'});
    const key=width+'-'+name;
    await sharp(shot).webp({quality:92}).toFile('captures/'+key+'.webp');
    const data=(await sharp(shot).resize({width:Math.min(width,980)}).jpeg({quality:78}).toBuffer()).toString('base64');
    for(const part of data.match(/.{1,3800}/g)) console.log('MRSHOT:'+key+':'+part);
    console.log('WIDTH',key,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.goto(base);
  const reject = page.getByRole('button',{name:'拒絕分析'});
  if (await reject.isVisible()) await reject.click();
  await snap('home');
  await page.locator('.mast-tools [data-reader-open=search]').click();
  await page.locator('.mr-results a').first().waitFor();
  await page.locator('#mr-menu input').fill(coding?'Canvas':'台灣');
  await page.locator('.mr-results a').first().waitFor();
  await snap('search');
  await page.keyboard.press('Escape');
  await page.locator(coding?'[data-filter=interview]':'[data-market=taiwan]').click();
  await page.locator(coding?'[data-filter=interview][aria-pressed=true]':'[data-market=taiwan][aria-pressed=true]').waitFor();
  const link=page.locator(coding?'.coding-feed-card':'.fh-story:not([hidden])').first();
  await link.click();
  await page.waitForURL('**/posts/**');
  await page.locator('.reader-actions [data-save]').waitFor();
  if(await reject.isVisible()) await reject.click();
  await snap('article');
  await page.locator('.reader-actions [data-save]').click();
  await page.reload();
  await page.locator('.reader-actions [aria-pressed=true]').waitFor();
  await page.locator('.mast-tools [data-reader-open=saved]').click();
  await page.locator('.mr-results a').first().waitFor();
  await page.keyboard.press('Escape');
  if(coding && await page.locator('.mr-answer').count())await page.locator('.mr-answer summary').click();
  await page.locator('.mr-next').evaluate(e=>e.scrollIntoView({behavior:'instant'}));
  await snap('related');
  if (coding) {
    await page.goto(base+'posts/claude-code-mcp-events-ci/');
    await page.locator('.prose pre').first().evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));
    await snap('code');
  }
  await page.goto(base);
  await page.locator('.mr-weekly').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));
  await snap('weekly');
  assert(await page.locator('.foot-inner').evaluate(e=>e.getBoundingClientRect().bottom <= innerHeight-65));
  assert.equal(errors.length,0);
  await page.close();
}
assert(readFileSync('dist/weekly.xml','utf8').includes('<item>'));
}finally{await browser.close();server.close()}
