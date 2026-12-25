const http=require('http'),fs=require('fs'),path=require('path'),{chromium}=require('playwright');
const root=process.argv[2],out=process.argv[3];
const types={'.js':'text/javascript','.html':'text/html','.png':'image/png','.ttf':'font/ttf','.json':'application/json','.ico':'image/x-icon'};
const srv=http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(q.url.split('?')[0]));
 if(!f.startsWith(root)||!fs.existsSync(f)||fs.statSync(f).isDirectory())f=path.join(root,'index.html');
 r.setHeader('content-type',types[path.extname(f)]||'application/octet-stream');fs.createReadStream(f).pipe(r);}).listen(4173,async()=>{
 const b=await chromium.launch();
 for(const [n,w,h,m] of [['desktop',1440,900,0],['portrait',390,844,1],['landscape',844,390,1],['se-landscape',667,375,1]]){
  const c=await b.newContext({viewport:{width:w,height:h},hasTouch:!!m,isMobile:!!m});const p=await c.newPage();
  for(const route of ['/','/solo','/categories','/circle/TEST']){
   await p.goto('http://localhost:4173'+route);await p.waitForTimeout(3500);
   await p.screenshot({path:`${out}/${n}${route.replace(/\//g,'_')||'_home'}.png`});}
  await c.close();}
 await b.close();srv.close();});
