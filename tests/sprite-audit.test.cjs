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
  for(const model of Object.keys(vm.runInContext('buildingModels',c)))for(const phase of ['placing','walking','building']){
   map.construction={job:{model,color:'Blue',phase,site:{x:pawn.x+2,y:pawn.y,valid:true},elapsed:3}};draw(map,pawn,1600);
  }
 }
});

test('porch house is gone from the catalog and the tilted simple house uses the left-leaning sprite',async()=>{
 const {c,images}=await setup();
 const models=vm.runInContext('buildingModels',c);
 assert.equal(models.House2,undefined);assert.ok(!Object.values(models).some(m=>m.name==='Casa com varanda'));
 assert.equal(models.House1.tiltedSprite,'House2');
 for(const color of ['Blue','Red','Purple','Yellow'])assert.match(images['buildingHouse2'+color].srcPath,new RegExp(color+' Buildings/House2.png$'));
 const map=c.MapGenerator.generateHome();map.name='Lar';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const pawn={...map.spawn,depth(){return this.y;},draw(){}};
 const houses=[images.buildingHouse1Red,images.buildingHouse2Red];
 function render(){
  const drawn=[];
  const ctx=new Proxy({drawImage(image,...args){if(houses.includes(image))drawn.push([image.srcPath.split('/').pop(),...args]);}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
  c.createScene({clientWidth:1280,clientHeight:720,getContext:()=>ctx},images,{matches:true})(map,pawn,0);
  return drawn;
 }
 const house={kind:'house',model:'House1',color:'Red',x:Math.floor(pawn.x)-3,y:Math.floor(pawn.y)-1,hill:0};
 map.decorations.push(house);
 const plain=render();house.tilted=true;const tilted=render();
 assert.equal(plain.length,1);assert.equal(plain[0][0],'House1.png');
 assert.equal(tilted.length,1);assert.equal(tilted[0][0],'House2.png');assert.deepEqual(tilted[0].slice(1),plain[0].slice(1));
 map.decorations.pop();
 map.construction={job:{model:'House1',color:'Red',phase:'placing',tilted:true},preview:{x:house.x,y:house.y,valid:true}};
 assert.equal(render()[0][0],'House2.png');
 map.construction.job.tilted=false;assert.equal(render()[0][0],'House1.png');
});
test('arrow button tilts only while placing a simple house and the tilt is saved with the building',()=>{
 const store=new Map(),elements={};
 const el=id=>elements[id]??={id,hidden:false,textContent:'',children:[],classList:{toggle(){}},
  querySelector:()=>el(id+'-child'),querySelectorAll:()=>[],replaceChildren(){},append(){},showModal(){this.open=true;},close(){this.open=false;}};
 const c=vm.createContext({console,Math,Date,JSON,localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},document:{getElementById:el,createElement:()=>el('new')}});
 for(const f of ['world/buildings','world/collisions','world/map-generator','world/encounter','ui/home-construction'])vm.runInContext(fs.readFileSync('src/'+f+'.js','utf8'),c);
 const r=vm.runInContext(`(()=>{
  const map=MapGenerator.generateHome();map.name='Lar';
  const pawn={...map.spawn,pause(){},follow(){}};
  const inventory={resources:{wood:99,gold:99,stone:99},spend:()=>true,refund(){},stop(){},drops:[]};
  const wallet={coins:99,spend:()=>true,refund(){}};
  const build=createHomeConstruction(inventory,pawn,wallet);build.attach(map);
  const out={before:build.canTilt};
  // Drive the catalog: pick a model, then a color.
  globalThis.pick=(model,color)=>{const cards=[];document.createElement=()=>{const card={innerHTML:'',querySelector:()=>card.button,button:{}};cards.push(card);return card;};
   document.getElementById('open-construction').onclick();
   const index=Object.keys(buildingModels).indexOf(model);cards[index].button.onclick();
   cards.at(-1-(3-['Blue','Red','Purple','Yellow'].indexOf(color))).button.onclick();};
  pick('House3','Red');out.warehouse=build.canTilt;out.warehouseFlip=build.tilt();build.cancel();
  pick('House1','Red');out.house=build.canTilt;out.flip=build.tilt();out.flipped=build.job.tilted;
  out.savedJob=JSON.parse(localStorage.getItem('cripta.home.construction-job.v1')).tilted;
  build.tilt();out.back=build.job.tilted;build.tilt();
  const site={x:Math.floor(pawn.x)-3,y:Math.floor(pawn.y)-1};
  build.job.site=site;build.job.phase='building';build.job.elapsed=15;out.walkingFlip=build.tilt();
  build.update(.1);
  const saved=JSON.parse(localStorage.getItem('cripta.home.buildings.v1'));
  out.built=saved.at(-1).tilted;
  return out;
 })()`,c);
 assert.deepEqual(JSON.parse(JSON.stringify(r)),{before:false,warehouse:false,warehouseFlip:false,house:true,flip:true,flipped:true,savedJob:true,back:false,walkingFlip:false,built:true});
 const reloaded=vm.runInContext(`(()=>{const b=createHomeConstruction({resources:{},stop(){},drops:[]},{x:0,y:0,pause(){},follow(){}},{coins:0});const map=MapGenerator.generateHome();map.name='Lar';b.attach(map);return map.decorations.filter(d=>d.kind==='house'&&d.color).map(d=>d.tilted);})()`,c);
 assert.deepEqual(JSON.parse(JSON.stringify(reloaded)),[true]);
 // Porch houses saved before the change load as tilted simple houses, keeping their look.
 store.set('cripta.home.buildings.v1',JSON.stringify([{kind:'house',model:'House2',color:'Blue',x:12,y:12}]));
 const legacy=vm.runInContext(`(()=>{const b=createHomeConstruction({resources:{},stop(){},drops:[]},{x:0,y:0,pause(){},follow(){}},{coins:0});const map=MapGenerator.generateHome();map.name='Lar';b.attach(map);return map.decorations.filter(d=>d.kind==='house'&&d.color).map(d=>[d.model,d.tilted]);})()`,c);
 assert.deepEqual(JSON.parse(JSON.stringify(legacy)),[['House1',true]]);
});
test('adventure enemies and effects remain within their real sprite sheets in every phase',async()=>{
 const {c,images,ctx}=await setup(),map=c.MapGenerator.generateHome();map.name='Aventura';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const pawn={...map.spawn,depth(){return this.y;},draw(){}},canvas={clientWidth:1280,clientHeight:720,getContext:()=>ctx};
 const draw=c.createScene(canvas,images,{matches:false});
 const configs=vm.runInContext('enemyTypes',c);map.encounter={hp:10,coins:[],enemies:[],effects:[]};
 for(const kind of ['gnome','yellowGnome','bear','snake','hyena','minotaur'])for(const phase of ['patrol','strike','recover'])for(const clock of [0,.01,.1,.39,.65,.9,1.5,12]){
  map.encounter.enemies=[{kind,x:pawn.x+1,y:pawn.y,config:configs[kind],hp:configs[kind].hp,phase,clock,facing:clock>.5?-1:1,moving:clock>.1}];
  map.encounter.effects=[{kind:'dust',x:pawn.x,y:pawn.y,left:.4,duration:.8},{kind:'pulse',x:pawn.x,y:pawn.y,left:.1},{kind:'arrow',x:pawn.x,y:pawn.y,arc:30,angle:1},{kind:'enemyShot',x:pawn.x,y:pawn.y},{kind:'enemyShot',x:pawn.x,y:pawn.y,age:.2,sprite:'bone'}];draw(map,pawn,1200);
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
