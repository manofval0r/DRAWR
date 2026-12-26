// node keys-check.js: taps the on-screen keys the way fingers do (quick taps, two at once). Run after app-demo/build.mjs
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
for(const [w,h] of [[390,844],[844,390]]){const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true});const p=await c.newPage();await p.goto('file://' + require('path').resolve(__dirname, '../app-demo') + '/dist/app.html#turn,4,still');await p.waitForTimeout(1200);
const v=()=>p.getByLabel('Your answer').inputValue();
for(const k of 'cuba')await p.getByRole('button',{name:k,exact:true}).tap();console.log('tap',await v());await p.getByRole('button',{name:'Delete'}).tap();console.log('del',await v());
await p.evaluate(()=>{const t=n=>document.querySelector(`[aria-label="${n}"]`);for(const n of ['x','y','z']){const e=t(n),r=e.getBoundingClientRect(),o={bubbles:true,cancelable:true,clientX:r.x+5,clientY:r.y+5,button:0,buttons:1};e.dispatchEvent(new MouseEvent('mousedown',o));e.dispatchEvent(new MouseEvent('mouseup',o));}});await p.waitForTimeout(200);console.log('fast',await v());
await p.getByRole('button',{name:'s',exact:true}).click();await p.waitForTimeout(100);console.log('click',await v());await c.close()}
await b.close()})()
