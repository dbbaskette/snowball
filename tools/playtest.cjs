// Run with Playwright installed, optionally using PLAYWRIGHT_PATH and CHROMIUM_PATH.
const {chromium}=require(process.env.PLAYWRIGHT_PATH || 'playwright');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const dest=process.env.SHOTS;
const url=process.env.PLAY_URL || 'http://127.0.0.1:53328/';
async function answer(page) {
  await page.evaluate(()=>{
    const q=window.__snowball.match.question;
    if(q.taps || q.format==='choice'){
      const i=(q.taps||q.options).findIndex(s=>String(s)===String(q.answer) || (q.unit==='$' && Number(s)===Number(q.answer)));
      document.querySelectorAll('#choices button')[i].click();
    } else {
      document.querySelector('#answer').value=q.answer;
      document.querySelector('#answer-form').requestSubmit();
    }
  });
  await page.waitForFunction(()=>__snowball.match.phase==='field');
}
async function run(browser,width,height,grade,mode,touch) {
  const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch});
  const p=await ctx.newPage(),errors=[];
  p.setDefaultTimeout(65000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)});
  p.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text())}});
  const press=sel=>touch?p.locator(sel).tap():p.locator(sel).click();
  async function snap(name){
    if(dest) await p.screenshot({type:'jpeg',quality:88,path:path.join(dest,mode+'-'+name+'.jpg')});
  }
  try{
    await p.addInitScript(()=>localStorage.setItem('frostpeak.sound','off'));
    await p.goto(url+'?debug');await p.evaluate(()=>document.fonts.ready);
    await press('#grades button:nth-child('+(grade+1)+')');
    if(mode!=='classic'){
      await press('#format');await snap('modes');
      await press('[data-mode="'+mode+'"]');
    }
    await snap('lobby');
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await press('#quick-play');
    await p.waitForSelector('#quiz:not([hidden]),dialog[open]');
    if(await p.locator('dialog').isVisible())throw Error(await p.locator('dialog').innerText());
    assert.equal(await p.evaluate(()=>__snowball.match.mode),mode);
    await snap('quiz');
    await answer(p);
    await p.waitForFunction(()=>__snowball.arena.time>1.15);
    if(!touch)await p.mouse.move(width*.4,height*.41);
    await snap('play');
    if(!touch) {
      await p.locator('#pack').focus();await p.keyboard.press('Enter');
      assert.equal(await p.evaluate(()=>__snowball.match.phase),'math');
      await press('#leave-sideline');
    }
    const cd=await ctx.newCDPSession(p);
    const evt=(type,dx=0)=>cd.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x:Math.round(width*.5)+dx,y:Math.round(height*.52)}]});
    if(touch){await evt('touchStart');await evt('touchMove',-22)}
    else await p.mouse.down();
    await p.waitForFunction(()=>!!__snowball.arena.aim && !__snowball.arena.reticle.hidden && !__snowball.arena.marker.hidden);
    await snap('aim');
    if(touch)await evt('touchEnd');else await p.mouse.up();
    const frozen=await p.evaluate(()=>{
      document.querySelector('#pack').click();
      const {arena:a,match:m}=__snowball;
      return [m.phase,m.shots,a.time,a.incoming.length,a.shots.length,m.lives];
    });
    assert.equal(frozen[0],'math');assert.equal(frozen[1],1);
    await p.waitForTimeout(550);
    assert.deepEqual(await p.evaluate(()=>{const {arena:a,match:m}=__snowball;return [m.phase,m.shots,a.time,a.incoming.length,a.shots.length,m.lives]}),frozen);
    await press('#leave-sideline');
    await p.waitForFunction(()=>!__snowball.arena.shots.length);
    if (mode==='practice' || mode==='classic') {
      // Advance only the game clock for a long match. Snap and throw using the game's
      // keyboard path. Each contact still goes through the full 3D collision code.
      const outcome=await p.evaluate(()=>{
        const {arena:a,match:m}=__snowball;
        for(let frame=0;frame<9000 && m.phase!=='done';frame++){
          if(m.phase==='math'){
            const q=m.question;
            if(q.taps||q.format==='choice'){
              const i=(q.taps||q.options).findIndex(s=>String(s)===String(q.answer)||(q.unit==='$' && Number(s)===Number(q.answer)));
              document.querySelectorAll('#choices button')[i].click();
            }else{
              document.querySelector('#answer').value=q.answer;
              document.querySelector('#answer-form').requestSubmit();
            }
          }
          const target=a.squad.standing.find(r=>r.winding)||a.squad.standing.find(r=>r.exposed);
          if(target && a.canThrow()){
            a.snapTo(target.index);a.keyAim(true);a.keyAim(false);
          }
          a.update(1/30);
        }
        return {result:m.result,score:m.score,hits:m.hits,shots:m.shots,round:m.round};
      });
      console.log('Match',mode,outcome);
      assert(outcome.result);
      if (mode==='practice') assert.equal(outcome.result,'won');
      await p.locator('dialog[open]').waitFor();await snap('results');
      await press('dialog button:has-text("Choose arena")');
    } else {
      await press('#pause');await press('dialog button:has-text("Leave arena")');
    }
    await press('#locker');await snap('locker');await press('dialog button:has-text("Done")');
    await press('#tour');await snap('tour');
    if (mode==='classic') {
      await press('dialog button:has-text("Play stop")');
      await p.waitForFunction(()=>window.__snowball?.match?.trail.stop===0);
      assert.deepEqual(await p.evaluate(()=>[__snowball.match.mode,__snowball.match.trail.grade,__snowball.match.trail.location]),['practice',grade,0]);
      await press('#pause');await press('dialog button:has-text("Leave arena")');
      await press('#locker');
      await press('.pick button:has-text("Owl")');
      await press('.lenses button:has-text("Violet")');
      await press('dialog button:has-text("Done")');
      await p.reload();
      assert.match(await p.locator('#player').innerText(),/Owl/);
      assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('frostpeak.league')).roster[1].goggles),2);
    } else await p.keyboard.press('Escape');
    assert.deepEqual(errors,[]);
    console.log('PASS',width,height,grade,mode);
  }finally{await ctx.close()}
}
(async()=>{
  let server,b;
  try{
    if(dest)fs.mkdirSync(dest,{recursive:true});
    if(!process.env.PLAY_URL){
      server=spawn(process.execPath,['server.js','--port','53328'],{stdio:['ignore','pipe','inherit']});
      await new Promise((resolve,reject)=>{server.stdout.once('data',resolve);server.once('exit',()=>reject(Error('Server stopped')))});
    }
    b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
    const failures=[];
    for(const test of [[1280,800,4,'classic',false],[390,844,6,'boss',true],[844,390,0,'practice',true],
      [375,812,3,'survival',true],[1024,768,5,'escape',false],[768,1024,2,'fortress',true]]){
      if(!process.argv[2]||process.argv.slice(2).includes(test[3])){
        try {await run(b,...test)} catch(error){console.error(test[3], error);failures.push(test[3])}
      }
    }
    assert.deepEqual(failures,[]);
  }finally{if(b)await b.close();server?.kill()}
})().catch(e=>{console.error(e);process.exitCode=1});
