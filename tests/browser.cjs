const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const root = path.resolve(__dirname, '../dist');
const map = {
  '/': ['index.html','text/html; charset=utf-8'],
  '/style.css': ['style.css','text/css; charset=utf-8'],
  '/app.mjs': ['app.mjs','text/javascript; charset=utf-8'],
  '/model.mjs': ['model.mjs','text/javascript; charset=utf-8'],
};
const server = http.createServer((req, res) => {
  const item = map[req.url];
  if (!item) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type',item[1]); res.end(fs.readFileSync(path.join(root,item[0])));
});

(async () => {
  await new Promise((accept) => server.listen(0,'127.0.0.1',accept));
  let browser;
  try {
    browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_BIN });
    const url = 'http://127.0.0.1:' + server.address().port + '/';
    for (const width of [320,390,736,737,1024]) {
      const ctx = await browser.newContext({ viewport:{width,height:900}, colorScheme:width===390?'dark':'light' });
      const page = await ctx.newPage(), errors=[], external=[];
      page.on('pageerror',(e)=>errors.push(String(e)));
      page.on('request',(r)=>{ if(!r.url().startsWith(url)) external.push(r.url()); });
      await page.goto(url);
      assert.equal(await page.locator('#outcome').innerText(),'列10に一致');
      assert.match(await page.locator('#calculation').innerText(),/A×D.+XOR = 10/);
      assert.equal(await page.locator('#compare tbody tr').count(),16);
      const assignment = page.getByLabel('割付 任意');
      await assignment.fill('A=3, D=9, A×D=10');
      assert.match(await page.locator('#match-list').innerText(),/登録どおり/);
      await assignment.fill('A=3, D=9, A×D=10, B=10');
      assert.match(await page.locator('#match-list').innerText(),/割付が衝突：B/);
      if(process.env.EVIDENCE_DIR && width===1024) await page.screenshot({path:path.join(process.env.EVIDENCE_DIR,'oa-1024.png'),fullPage:true});
      await assignment.fill('A=3, D=9, A×D=11');
      assert.match(await page.locator('#allocation').innerText(),/列11.+一致しません/);
      await assignment.fill('A=3, D=9, Z=16');
      assert.match(await page.locator('#allocation').innerText(),/未判定/);
      assert.doesNotMatch(await page.locator('#match-list').innerText(),/未割付/);
      await page.getByText('直交表をすべて表示',{exact:true}).click();
      assert.equal(await page.locator('#whole-table tbody tr').count(),16);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.locator('#size').selectOption('8');
      assert.equal(await page.locator('#outcome').innerText(),'列3に一致');
      await page.locator('#factor2').focus();
      await page.keyboard.press('Home');
      assert.match(await page.locator('#outcome').innerText(),/異なる2列/);
      await page.getByLabel('表を貼り付ける').check();
      assert.equal(await page.locator('#comparison').isVisible(),false);
      await page.getByRole('button',{name:'逆符号の例'}).click();
      assert.equal(await page.locator('#outcome').innerText(),'列3と逆符号');
      assert.doesNotMatch(await page.locator('#calculation').innerText(),/XOR/);
      assert.match(await page.locator('#match-list').innerText(),/候補/);
      if(process.env.EVIDENCE_DIR && (width===320||width===390)) await page.screenshot({path:path.join(process.env.EVIDENCE_DIR,'oa-'+width+'.png'),fullPage:true});
      const original = await page.locator('#grid-input').inputValue();
      await page.locator('#grid-input').fill(original.replace('1\t1', '3\t1'));
      assert.equal(await page.locator('#comparison').isVisible(),false);
      await page.getByRole('button',{name:'表を読み込む'}).click();
      assert.match(await page.locator('#grid-error').innerText(),/1\/2 または ±1/);
      await page.locator('#grid-input').fill(original.split('\n').map((r)=>r.split('\t').filter((_,i)=>i!==2).join('\t')).join('\n'));
      await page.getByRole('button',{name:'表を読み込む'}).click();
      assert.equal(await page.locator('#outcome').innerText(),'一致する列なし');
      assert.equal(await page.locator('#compare tbody tr').count(),8);
      await page.locator('#grid-input').fill(original.replace('候補', '非常に長い列の説明'.repeat(49)));
      await page.getByRole('button',{name:'表を読み込む'}).click();
      assert.equal(await page.locator('#outcome').innerText(),'列3と逆符号');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.deepEqual(external,[]);
      assert.deepEqual(errors,[]);
      await ctx.close();
      console.log(width+'px passed: generated L8/L16, signed-column comparison, collisions, explicit invalidation, long headings, keyboard and no external requests');
    }
  } finally {
    if(browser) await browser.close();
    server.close();
  }
})().catch((e)=>{console.error(e);process.exitCode=1;});
