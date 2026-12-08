const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const load=file=>{const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),c);return c;};
const seeded=seed=>{let state=seed;return()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);};
const count=(map,kind)=>map.decorations.filter(item=>item.kind===kind).length;

test('desert scenery is rocks, cacti (the trees) and dry bushes; no gold stones',()=>{
 const total={tree:0,bush:0};
 const {MapGenerator}=vm.runInContext('({MapGenerator})',load('world/map-generator'));
 for(let seed=1;seed<=12;seed++){
  const map=MapGenerator.generate(seeded(seed),{biome:'desert'});
  assert.equal(map.desert,true);
  assert.equal(count(map,'gold'),0);
  assert.ok(count(map,'rock')>0);
  total.tree+=count(map,'tree');total.bush+=count(map,'bush');
  assert.equal(map.sheep.length,0);
  const kinds=new Set(map.decorations.map(item=>item.kind));
  for(const kind of kinds)assert.ok(['rock','tree','bush','house','tower','waterRock','mine','villageHouse','villageTower'].includes(kind),kind);
 }
 assert.ok(total.tree>20&&total.bush>20,'cacti and dry bushes appear: '+JSON.stringify(total));
});

test('desert follows the forest layout rules: same terrain from the same seed, fewer pools',()=>{
 const {MapGenerator}=vm.runInContext('({MapGenerator})',load('world/map-generator'));
 const forest=MapGenerator.generate(seeded(7)),desert=MapGenerator.generate(seeded(7),{biome:'desert'});
 assert.deepEqual(desert.land,forest.land);
 assert.equal(desert.raised.flat().some(Boolean),false);assert.equal(desert.stairs.length,0);assert.equal(desert.layers.length,1);
 assert.equal(forest.raised.flat().some(Boolean),true);
 const pools=map=>map.pools.flat().filter(Boolean).length;
 assert.ok(pools(desert)<pools(forest));
 assert.equal(count(forest,'tree')>0,true);
 assert.equal(MapGenerator.generateHome().desert,false);
});

test('scene draws a desert map with the desert images and others with the base ones',()=>{
 const c=vm.createContext({MapGenerator:{size:50},mountainHeight:()=>0,rockFootprint:()=>({y:0,ry:0})});
 vm.runInContext(fs.readFileSync('src/render/scene.js','utf8'),c);
 const used=new Set(),ctx=new Proxy({drawImage(image){used.add(image.name)}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
 const make=name=>new Proxy({},{get:(o,k)=>k==='sandRipples'?[{name,width:28,height:10}]:({name,width:192,height:192})});
 const grid=()=>Array.from({length:50},()=>Array(50).fill(1));
 const base=make('base'),sand=make('sand');
 const map={surface:grid(),dry:grid(),raised:Array.from({length:50},()=>Array(50).fill(0)),paths:Array.from({length:50},()=>Array(50).fill(0)),heights:Array.from({length:50},()=>Array(50).fill(0)),layers:[],stairs:[],decorations:[],sheep:[],npcs:[],theme:0};
 const canvas={clientWidth:1280,clientHeight:720,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width:1280,height:720})};
 const draw=c.createScene(canvas,base,{matches:true},sand),pawn={x:25,y:25,depth:()=>25,draw(){}};
 draw(map,pawn,0);assert.deepEqual([...used],['base']);
 used.clear();map.desert=true;draw(map,pawn,0);assert.deepEqual([...used],['sand']);
});

test('gold mines are rare, solid until destroyed, and pay a fixed amount of gold',()=>{
 const c=load('world/map-generator');
 for(const f of ['world/buildings','world/collisions','world/encounter'])vm.runInContext(fs.readFileSync('src/'+f+'.js','utf8'),c);
 vm.runInContext('globalThis.resourceDropMotion=d=>({settled:true})',c);
 const {MapGenerator}=vm.runInContext('({MapGenerator})',c);
 let withMine=null,total=0;
 for(let seed=1;seed<=40;seed++){
  const map=MapGenerator.generate(seeded(seed),{biome:'desert'});
  const mines=map.decorations.filter(item=>item.kind==='mine');
  assert.ok(mines.length<=3);total+=mines.length;
  for(const mine of mines){assert.equal(mine.hp,30);assert.equal(mine.state,'active');}
  if(mines.length&&!withMine)withMine=map;
  assert.equal(map.decorations.filter(item=>item.kind==='mine').length>0,mines.length>0);
 }
 assert.ok(total>0&&total<40*2,'mines appear, but rarely: '+total);
 assert.equal(MapGenerator.generate(seeded(3)).decorations.some(item=>item.kind==='mine'||item.kind==='villageTower'),false);
 const map=withMine,mine=map.decorations.find(item=>item.kind==='mine');
 map.name='Aventura';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const pawn={x:mine.x+1.5,y:mine.y+1.1,heading:{x:0,y:-1},facing:1};
 const solid=()=>vm.runInContext('canStand',c)(map,{x:0,y:0},mine.x+1.5,mine.y+.3);
 assert.equal(solid(),false);
 for(const level of [1,6]){
  mine.hp=30;mine.state='active';mine.clock=0;
  const coins=[],reward=v=>coins.push(v);
  const encounter=vm.runInContext('createEncounter',c)(map,pawn,'knight',reward,{level});
  encounter.enemies.length=0;encounter.update(0);
  for(let i=0;i<8&&mine.state==='active';i++){
   encounter.attack();for(let t=0;t<12;t++)encounter.update(.1);
  }
  assert.equal(mine.state==='destroying'||mine.state==='ruin',true);
  for(let t=0;t<12;t++)encounter.update(.1);
  // Coins already picked up by the player plus coins still on the ground.
  assert.equal(coins.length+encounter.coins.length,5);
  assert.equal(coins.reduce((sum,v)=>sum+v,0)+encounter.coins.reduce((sum,coin)=>sum+coin.value,0),10);
  assert.equal(mine.state,'ruin');
  assert.equal(solid(),true===false);
 }
});

test('desert villages are a tower with at least two cottages and never overlap other structures',()=>{
 const {MapGenerator}=vm.runInContext('({MapGenerator})',load('world/map-generator'));
 let villages=0,houseCount=0;
 for(let seed=1;seed<=30;seed++){
  const map=MapGenerator.generate(seeded(seed),{biome:'desert'});
  const towers=map.decorations.filter(item=>item.kind==='villageTower'),houses=map.decorations.filter(item=>item.kind==='villageHouse');
  assert.ok(towers.length<=3);assert.ok(houses.length<=21,'few cottages: '+houses.length);
  for(const a of towers)for(const b of towers)if(a!==b)assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=16,'villages are isolated');villages+=towers.length;houseCount+=houses.length;
  for(const tower of towers)assert.ok(houses.filter(h=>Math.hypot(h.x-tower.x,h.y-tower.y)<11).length>=4);
  const cells=new Set();
  for(const item of map.decorations.filter(i=>['villageTower','villageHouse','mine'].includes(i.kind)))
   for(let x=item.x;x<item.x+(item.kind==='mine'?3:2);x++){const key=x+','+item.y;assert.ok(!cells.has(key),'overlap '+key);cells.add(key);}
 }
 assert.ok(houseCount/villages>=4,'villages have several houses: '+houseCount/villages);
 assert.ok(villages>=20,'villages appear in most worlds: '+villages);
});
test('desert cactus sheets keep the tree frame layout and the stumps exist',()=>{
 const size=file=>{const b=fs.readFileSync(file);assert.equal(b.toString('latin1',1,4),'PNG');return [b.readUInt32BE(16),b.readUInt32BE(20)];};
 for(let variant=1;variant<=4;variant++){
  assert.deepEqual(size('assets/desert/cactus/Cactus'+variant+'.png'),[144*8,192]);
  assert.deepEqual(size('assets/desert/cactus/Stump'+variant+'.png'),[144,192]);
 }
});
