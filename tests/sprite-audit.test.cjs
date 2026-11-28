const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
async function setup(){
 const c=vm.createContext({console});
 for(const file of ['world/buildings','world/collisions','world/map-generator','world/ocean-scenery','world/encounter','world/home-inventory','actors/pawn-animation','actors/home-npcs','world/raid-simulation','world/home-raid','render/scene','assets'])vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),c);
 c.Image=class{set src(src){const b=fs.readFileSync(src);assert.equal(b.toString('ascii',1,4),'PNG',src);this.width=b.readUInt32BE(16);this.height=b.readUInt32BE(20);this.srcPath=src;this.onload();}};
 c.MapGenerator=vm.runInContext('MapGenerator',c);
 const images=await c.loadImages();let draws=0;
 const ctx=new Proxy({drawImage(image,...args){assert.ok(image,'missing sprite');assert.ok(args.every(Number.isFinite),'nonfinite draw '+image.srcPath+' '+args);if(args.length===8){const [x,y,w,h]=args;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=image.width+.001&&y+h<=image.height+.001,'invalid crop '+image.srcPath+' '+args.slice(0,4)+' / '+image.width+'x'+image.height);}draws++;}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
 return {c,images,ctx,get draws(){return draws;}};
}
test('all class/tool frames, attacks, guard, harvesting and construction use valid sprite rectangles',async()=>{
 const {c,images,ctx}=await setup();
 for(const role of ['pawn','knight','archer','lancer','monk'])for(const motion of ['idle','walk','run'])for(const elapsed of [0,.1,.9,10,36000]){
  const player={x:2,y:2,facing:1,motion,elapsed,character:role};
  for(const equipped of role==='pawn'?['','Hammer','Axe','Knife','Pickaxe','Wood','Gold']:[''])c.drawPawn(ctx,images,player,0,64,64,null,equipped?{equipped}:null,null);
  if(role!=='pawn')for(const time of [0,.1,.4,1,10])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])c.drawPawn(ctx,images,player,0,64,64,{stats:{interval:.4},swing:{time,dx,dy}},null,null);
 }
 for(const role of ['knight'])c.drawPawn(ctx,images,{x:1,y:1,facing:1,motion:'idle',elapsed:10,character:role},0,64,64,{guarding:true},null,null);
 for(const kind of ['tree','gold','rock','house'])for(const time of [0,.25,.59])c.drawPawn(ctx,images,{x:1,y:1,facing:1,motion:'idle',elapsed:1,character:'pawn'},0,64,64,null,{duration:.6,swing:{kind,time,dx:1}},null);
 c.drawPawn(ctx,images,{x:1,y:1,facing:1,motion:'idle',elapsed:1,character:'pawn'},0,64,64,null,null,{job:{phase:'building',elapsed:10}});
});
test('generated maps and construction states render with real asset dimensions',async()=>{
 const {c,images,ctx}=await setup();
 for(let seed=0;seed<8;seed++){
  let state=seed+1;const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const map=seed?c.MapGenerator.generate(random):c.MapGenerator.generateHome();map.name=seed?'Aventura':'Lar';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
  const pawn={...map.spawn,depth(){return this.y;},draw(){}};
  const canvas={clientWidth:1280,clientHeight:720,viewZoom:.6,getContext:()=>ctx};const draw=c.createScene(canvas,images,{matches:false});
  for(const [x,y] of [[.5,.5],[49.5,49.5],[25,25],[.5,49.5],[49.5,.5],...[map.spawn].map(p=>[p.x,p.y])]){pawn.x=x;pawn.y=y;for(const time of [0,1300,3600000])draw(map,pawn,time);}
  pawn.x=map.spawn.x;pawn.y=map.spawn.y;
  for(const model of ['House1','House2','House3','Tower','Barracks','Archery','Monastery','Castle'])for(const phase of ['placing','walking','building']){
   map.construction={job:{model,color:'Blue',phase,site:{x:pawn.x+2,y:pawn.y,valid:true},elapsed:3}};draw(map,pawn,1600);
  }
 }
});

test('adventure enemies and effects remain within their real sprite sheets in every phase',async()=>{
 const {c,images,ctx}=await setup(),map=c.MapGenerator.generateHome();map.name='Aventura';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const pawn={...map.spawn,depth(){return this.y;},draw(){}},canvas={clientWidth:1280,clientHeight:720,getContext:()=>ctx};
 const draw=c.createScene(canvas,images,{matches:false});
 const configs=vm.runInContext('enemyTypes',c);map.encounter={hp:10,coins:[],enemies:[],effects:[]};
 for(const kind of ['gnome','yellowGnome','bear'])for(const phase of ['patrol','strike','recover'])for(const clock of [0,.01,.1,.39,.65,.9,1.5,12]){
  map.encounter.enemies=[{kind,x:pawn.x+1,y:pawn.y,config:configs[kind],hp:configs[kind].hp,phase,clock,facing:clock>.5?-1:1,moving:clock>.1}];
  map.encounter.effects=[{kind:'dust',x:pawn.x,y:pawn.y,left:.4,duration:.8},{kind:'pulse',x:pawn.x,y:pawn.y,left:.1},{kind:'arrow',x:pawn.x,y:pawn.y,arc:30,angle:1},{kind:'enemyShot',x:pawn.x,y:pawn.y}];draw(map,pawn,1200);
 }
});
test('raid actors, passengers, spell targeting and repair rendering use valid sprites',async()=>{
 const {c,images,ctx}=await setup();c.showCharacterBanner=()=>{};
 const map=c.MapGenerator.generateHome();map.name='Lar';map.decorations.push({kind:'house',model:'Monastery',color:'Blue',x:map.spawn.x+4,y:map.spawn.y});
 const pawn={...map.spawn,facing:1,pause(){},setCharacter(){},spawn(m){this.x=m.spawn.x;this.y=m.spawn.y;}};
 const raid=c.createHomeRaid(map,pawn,{level:()=>3,construction:{saveRaidState(){},destroyByRaid(){}},warehouse:{clear(){}},inventory:{stop(){}},notify(){}});assert.equal(raid.start(),true);for(let i=0;i<1000&&raid.preparing;i++)raid.update(.025);assert.ok(raid.sim);
 const s=raid.sim;
 for(const role of ['pawn','knight','archer','monk','lancer'])for(const moving of [false,true])for(const time of [0,.01,.2,.7,1,2.3]){
  Object.assign(s.player,{role,hp:20,moving,attack:role==='pawn'?0:Math.max(0,.8-time),attackDuration:.8,guarding:role==='knight'&&time===0,working:role==='pawn'&&time===.2});s.clock=time;
  s.enemies=[{role:'yellow',x:pawn.x+1,y:pawn.y,hp:10,facing:-1,attack:Math.max(0,1.45-time),attackDuration:1.45,moving,animTime:time}];
  for(const n of raid.nodes())n.drawRaid(ctx,images,64,64);
 }
 const target=s.enemies[0];s.effects=[{kind:'monkEffect',target,x:0,y:0,time:.1,duration:.65}];target.x+=1;
 assert.equal(raid.nodes().filter(n=>n.x===target.x&&n.y===target.y).length,2);
 s.end();const b=s.buildings.find(b=>!b.protected);b.hp=10;s.orderRepair(b);
 // Repair uses the real Pawn; the raid must not draw a duplicate actor.
 assert.equal(raid.nodes().filter(n=>n.kind==='raidActor').length,s.effects.length);
});
test('HTML and stylesheet image references exist locally',()=>{
 const path=require('node:path');
 for(const file of ['index.html',...fs.readdirSync('styles').filter(n=>n.endsWith('.css')).map(n=>'styles/'+n)]){
  const text=fs.readFileSync(file,'utf8'),refs=file.endsWith('.css')?[...text.matchAll(/url\(['"]?([^)'"]+)['"]?\)/g)].map(m=>m[1]):[...text.matchAll(/(?:src|href)=["]([^"]+)["]/g)].map(m=>m[1]);
  for(const ref of refs)if(!/^(data:|https?:|#)/.test(ref)&&!ref.includes('var('))assert.ok(fs.existsSync(path.resolve(path.dirname(file),ref.split('?')[0])),file+': '+ref);
 }
});
