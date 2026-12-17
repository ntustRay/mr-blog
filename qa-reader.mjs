import { chromium } from 'playwright-core';
import { writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { setTimeout as wait } from 'node:timers/promises';
import assert from 'node:assert/strict';
import sharp from 'sharp';
const items=[];
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome']).toString().trim()});
try{
for (const repo of ['mr-blog','mr-financial-blog']) {
  const coding=repo==='mr-blog';
  const base='https://ntustray.github.io/'+repo+'/';
  const shots={};
  items.push(shots);
  for(let attempt=0;attempt<24;attempt++){
    const home=await fetch(base+'?v=reader'+attempt);
    if(home.ok && (await home.text()).includes('mr-trending'))break;
    await wait(15000);
  }
  const feed=await fetch(base+'weekly.xml');
  assert(feed.ok && (await feed.text()).includes('<item>'));
  const index=await fetch(base+'reading-index.json');
  assert(index.ok);
  console.log(repo,'articles',(await index.json()).length);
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

    shots[key]=(await sharp(shot).webp({quality:88}).toBuffer()).toString('base64');
    if(name==='home') {
      console.log(repo, width, await page.locator('.mr-trending h2').innerText(), (await page.locator('.mr-trending a').count()));
      const data=(await sharp(shot).resize({width:Math.min(width,980)}).jpeg({quality:78}).toBuffer()).toString('base64');
      for(const part of data.match(/.{1,3800}/g)) console.log('MRSHOT:'+repo+'-'+key+':'+part);
    }
    console.log('WIDTH',key,await page.evaluate(()=>[innerWidth,document.documentElement.scrollWidth]));
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.goto(base+'?v=reader-v3');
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
  await page.goto(base+'?v=reader-v3');
  await page.locator('.mr-weekly').evaluate(e=>e.scrollIntoView({behavior:'instant',block:'center'}));
  await snap('weekly');
  assert(await page.locator('.foot-inner').evaluate(e=>e.getBoundingClientRect().bottom <= innerHeight-65));
  assert.equal(errors.length,0);
  await page.close();
}

}
writeFileSync('MR-Blogs-Screenshots.html',`<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MR Coding & Financial · Chromium 截圖</title><style>body{max-width:1440px;margin:auto;padding:16px 3% 52px;background:#121312;color:#f4f1e9;font:16px/1.6 Arial,"Microsoft JhengHei",sans-serif}header{position:sticky;top:0;background:#121312f5;display:flex;gap:16px;padding:15px 0;border-bottom:1px solid #444;flex-wrap:wrap;align-items:center}select{background:#21221f;color:#f9ca6e;font:inherit;border:1px solid #555;padding:7px 12px;border-radius:6px}h1{font-size:21px;margin:0 auto 0 0}section{display:grid;grid-template-columns:minmax(0,2.6fr) minmax(0,1fr);gap:2.3vw}img{width:100%;border:1px solid #424342;border-radius:5px;box-sizing:border-box}h2{font-size:16px;font-weight:500;color:#d6d3c9}p{color:#b2b2a7;font-size:14px}button{color:inherit;background:none;border:0;cursor:pointer;font:inherit}button:hover{color:#f9ca6e}@media(max-width:760px){section{display:block}header{gap:8px}h1{width:100%}}</style><header><h1>MR Blog · 正式站截圖</h1><select aria-label="網站" id="site"><option>MR Coding</option><option>MR Financial</option></select><select aria-label="頁面" id="screen"></select><button id="next">下一張 →</button></header><p>Chromium · 桌機 1440 × 960，手機模擬 390 × 844。正式站畫面，統計數字以截圖當下為準。</p><section><div><h2>桌機</h2><img id="pc" alt="桌機版截圖"></div><div><h2>手機</h2><img id="phone" alt="手機版截圖"></div></section><script>
const shots=[${items.map(x=>JSON.stringify(x)).join(",")}]
const labels={home:'首頁',search:'搜尋',article:'文章',related:'接著讀',code:'程式碼',weekly:'週報與頁尾'}
const s=document.querySelector('#site'),v=document.querySelector('#screen')
function show(){const data=shots[s.selectedIndex];document.querySelector('#pc').src='data:image/webp;base64,'+data['1440-'+v.value];document.querySelector('#phone').src='data:image/webp;base64,'+data['390-'+v.value]}
function init(){const prev=v.value;v.replaceChildren();for(const [k,t] of Object.entries(labels)){if(shots[s.selectedIndex]['390-'+k])v.add(new Option(t,k,false,k===prev))}show()}
s.onchange=init;v.onchange=show;document.querySelector('#next').onclick=()=>{v.selectedIndex=(v.selectedIndex+1)%v.length;show()};init()</script></html>`);
}finally{await browser.close()}
