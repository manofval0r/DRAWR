const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const d=process.argv[2],b=await chromium.launch(),p=await b.newPage({viewport:{width:1600,height:900}});
for(const [name,files] of [['sheet-a',['desktop_.png','desktop_solo.png','desktop_categories.png','desktop_circle_TEST.png']],['sheet-b',['portrait_.png','portrait_solo.png','portrait_categories.png','portrait_circle_TEST.png','landscape_.png','landscape_solo.png','se-landscape_.png','se-landscape_solo.png']]]){
 await p.setContent('<body style="margin:0;background:#f0f;display:grid;grid-template-columns:repeat('+(name=='sheet-a'?2:4)+',1fr);gap:8px;align-items:start">'+files.map(f=>`<figure style="margin:0"><figcaption>${f}</figcaption><img style="width:100%" src="data:image/png;base64,${fs.readFileSync(d+'/'+f).toString('base64')}"></figure>`).join(''));
 await p.screenshot({path:d+'/../'+name+'.png',fullPage:true});}
await b.close();})();
