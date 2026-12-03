const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(level=3){const c=vm.createContext({});for(const file of ['src/world/encounter.js','src/world/raid-simulation.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);return c.createRaidPreview(level,()=>.5);}
test('raids start at level three, arrive by boat and scale with level',()=>{
 const low=setup(2);assert.equal(low.start(),false);assert.equal(low.nextRaid,450);
 const s=setup();assert.equal(s.allies.length,5);assert.equal(s.start(),true);assert.ok(s.boats.length>0);
 for(let i=0;i<200&&s.phase==='arrival';i++)s.tick(.05);
 assert.equal(s.phase,'battle');assert.ok(s.enemies.some(e=>e.role==='yellow'));assert.ok(s.enemies.every(e=>e.role!=='bear'));
 const high=setup(8);high.start();assert.ok(high.boats.reduce((n,b)=>n+b.passengers,0)>s.enemies.length);
});
test('destroyed buildings explode, free space and cannot be rebuilt',()=>{
 const s=setup();for(const b of s.buildings.filter(b=>b.protected))assert.equal(s.destroy(b),false);
 const w=s.buildings.find(b=>b.stock);assert.equal(s.destroy(w),true);
 assert.ok(Object.values(w.stock).every(n=>n===0));assert.equal(w.resident,undefined);
 assert.ok(s.effects.some(e=>e.kind==='explosion'));assert.equal(s.needsRepair(w),false);
 s.player.x=w.x+1;s.player.y=w.y+1.3;assert.equal(s.interact(w),'unavailable');assert.equal(s.orderRepair(w),false);
 for(let i=0;i<140;i++)s.tick(.05);
 assert.equal(w.ruined,true);assert.ok(s.clock>w.collapseUntil);assert.ok(s.walkable(w.x+1,w.y+.5));
});
test('raid lancer and knight strike directly at their longer reach without projectiles',()=>{
 for(const [role,reach] of [['lancer',3],['knight',2]]){
  const s=setup();s.start();s.phase='battle';s.boats=[];s.player.role=role;
  s.enemies=[{role:'gnome',x:s.player.x+reach-.1,y:s.player.y,hp:50,damage:0,range:1,speed:0,cooldown:10}];
  s.playerAttack(s.enemies[0]);
  assert.equal(s.shots.length,0,role);assert.ok(s.enemies[0].hp<50,role);
  const far=setup();far.start();far.phase='battle';far.boats=[];far.player.role=role;
  far.enemies=[{role:'gnome',x:far.player.x+reach+.3,y:far.player.y,hp:50,damage:0,range:1,speed:0,cooldown:10}];
  far.playerAttack(far.enemies[0]);assert.equal(far.enemies[0].hp,50,role);
 }
});
test('class switching uses dust, monastic defenders cause damage, end returns player to Pawn',()=>{
 const s=setup();s.start();const b=s.buildings.find(b=>b.model==='Monastery');s.player.x=b.x+1.5;s.player.y=b.y+1.3;
 assert.equal(s.interact(b),'changed');assert.equal(s.player.role,'monk');assert.ok(s.effects.some(e=>e.kind==='dust'));
 s.phase='battle';s.boats=[];s.enemies=[{role:'gnome',x:s.player.x+1,y:s.player.y,hp:50,damage:0,range:1,speed:0,cooldown:10}];
 s.playerAttack(s.enemies[0]);for(let i=0;i<18;i++)s.tick(.05);assert.ok(s.enemies[0].hp<50);
 s.end();assert.equal(s.player.role,'pawn');assert.ok(s.nextRaid>=300&&s.nextRaid<=600);
});
test('only the player can rebuild after the raid',()=>{
 const s=setup(),b=s.buildings.find(b=>b.model==='Archery');b.hp=10;s.end();
 const worker=s.allies.find(a=>a.role==='pawn'&&a.hp>0);worker.x=b.x+b.width/2;worker.y=b.y+1.3;
 for(let i=0;i<150;i++)s.tick(.05);
 assert.equal(b.hp,10);assert.equal(b.ruined,false);
 s.player.x=b.x+b.width/2;s.player.y=b.y+1.3;assert.equal(s.orderRepair(b),true);
 for(let i=0;i<150;i++)s.tick(.05);
 assert.equal(b.ruined,false);assert.equal(b.hp,b.maxHp);
});
test('landing is staggered and hidden by Dust on walkable land before combat',()=>{
 const s=setup();s.start();let first;
 for(let i=0;i<100;i++){s.tick(.05);if(s.enemies.length){first=s.enemies[0];break;}}
 assert.ok(first.landing);assert.equal(first.hidden,true);assert.ok(s.walkable(first.x,first.y));assert.equal(s.boats[0].unloaded,1);assert.ok(s.effects.some(e=>e.kind==='dust'&&Math.hypot(e.x-first.x,e.y-first.y)<.1));
 for(let i=0;i<20;i++)s.tick(.05);
 assert.equal(first.landing,null);assert.equal(first.hidden,false);assert.ok(first.x>=4.3);assert.ok(s.boats[0].unloaded>1);
});
test('villager shelters indoors during attack and leaves after battle',()=>{
 const s=setup();s.start();const a=s.allies.find(a=>a.role==='pawn');s.tick(.05);assert.equal(a.hidden,true);
 const door={x:a.home.x+a.home.width/2,y:a.home.y+1.2};
 const dust=s.effects.filter(e=>e.kind==='dust'&&e.x===door.x&&e.y===door.y);assert.equal(dust.length,1);
 s.tick(.05);assert.equal(s.effects.filter(e=>e.kind==='dust'&&e.x===door.x&&e.y===door.y).length,1);
 s.end();assert.equal(a.hidden,false);assert.equal(a.hp,a.maxHp);
});
test('building stays visibly burning between hits then explodes after sustained attacks',()=>{
 const s=setup();s.phase='battle';for(const a of s.allies){a.hp=0;a.dead=true;}
 const b=s.buildings.find(b=>b.color==='Blue'&&b.model==='House1');
 s.player.x=27;s.player.y=20;
 s.enemies=[{raidTarget:b,role:'gnome',x:b.x+1,y:b.y+1.1,hp:1000,damage:30,range:1,speed:0,cooldown:0,attack:0}];
 s.tick(.05);assert.equal(b.fire,1);assert.equal(b.ruined,false);
 for(let i=0;i<30;i++)s.tick(.05);assert.equal(b.fire,1);assert.equal(b.ruined,false);
 for(let i=0;i<160&&!b.ruined;i++)s.tick(.05);
 assert.equal(b.ruined,true);assert.ok(s.effects.some(e=>e.kind==='explosion'));assert.ok(b.collapseUntil>s.clock);
});
test('monk selects closest opponent and spell lands after casting',()=>{
 const s=setup();s.phase='battle';const monk=s.allies.find(a=>a.role==='monk');
 for(const a of s.allies)if(a!==monk){a.hp=0;a.dead=true;}
 const enemy=x=>({role:'gnome',x,y:monk.y,hp:100,damage:0,range:1,speed:0,cooldown:100,attack:0});
 const far=enemy(monk.x+3),near=enemy(monk.x+1);s.enemies=[far,near];s.tick(.05);
 assert.equal(s.shots[0].target,near);assert.equal(s.shots[0].kind,'magic');assert.ok(monk.attack>0);
 for(let i=0;i<15;i++)s.tick(.05);
 assert.ok(near.hp<100);assert.equal(far.hp,100);assert.ok(s.effects.some(e=>e.kind==='monkEffect'));assert.equal(s.effects.find(e=>e.kind==='monkEffect').target,near);
});
test('random coast arrivals cover all shores and avoid obstructed or overlapping landing sites',()=>{
 const c=vm.createContext({});for(const file of ['src/world/encounter.js','src/world/raid-simulation.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
 let seed=123;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;},sides=new Set();
 for(let trial=0;trial<12;trial++){
  const s=c.createRaidPreview(8,random);s.start();
  for(const boat of s.boats){const d=boat.dock;sides.add(d.side);
   assert.ok(Math.hypot(boat.x-d.x,boat.y-d.y)>=5-1e-9);
   for(const offset of [-.45,0,.45])assert.ok(s.walkable(d.landX+d.tx*offset,d.landY+d.ty*offset));
   for(const other of s.boats)if(other!==boat)assert.ok(Math.hypot(d.x-other.dock.x,d.y-other.dock.y)>=3);
  }
 }
 assert.equal(sides.size,4);
});
test('boats reach hull contact before unloading and next raid uses new landing points',()=>{
 const s=setup();s.start();const firstSites=s.boats.map(b=>({...b.dock}));
 for(const b of s.boats){const d=b.dock;
  if(d.side==='west')assert.ok(d.x*32+34>=4*32);
  if(d.side==='east')assert.ok(d.x*32-37<=29*32);
  if(d.side==='north')assert.ok(d.y*32+20>=3*32);
  if(d.side==='south')assert.ok(d.y*32-30<=21*32);
 }
 for(let i=0;i<180;i++){
  s.tick(.05);
  for(const b of s.boats)if(b.unloaded>0){assert.equal(b.docked,true);assert.ok(Math.hypot(b.x-b.dock.x,b.y-b.dock.y)<.001);}
 }
 s.end();s.start();
 for(const b of s.boats)assert.ok(firstSites.every(old=>Math.hypot(b.dock.x-old.x,b.dock.y-old.y)>2));
});
test('yellow sprite loops remain in bounds and release matches the firing frame',()=>{
 const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/world/encounter.js','utf8'),c);vm.runInContext(fs.readFileSync('src/world/raid-simulation.js','utf8'),c);
 for(const moving of [false,true])for(const time of [0,1,3,30,600,3600]){
  const frame=c.raidYellowFrame({moving,animTime:time},24);assert.ok(frame>=0&&frame<24);
 }
 assert.equal(c.raidYellowFrame({attack:1.45,attackDuration:1.45},24),0);
 assert.equal(c.raidYellowFrame({attack:.799,attackDuration:1.45},24),9);
 assert.equal(c.raidYellowFrame({attack:.001,attackDuration:1.45},24),11);
});

test('encounters use random 5–10 minute delays, are level gated and have stronger waves',()=>{
 const c=vm.createContext({});for(const file of ['src/world/encounter.js','src/world/raid-simulation.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);
 const low=c.createRaidPreview(2,()=>0);low.nextRaid=.01;low.tick(.05);assert.equal(low.phase,'peace');
 for(const roll of [0,.99]){const s=c.createRaidPreview(3,()=>roll);assert.equal(s.nextRaid,300+roll*300);s.nextRaid=.01;s.tick(.05);assert.equal(s.phase,'arrival');assert.ok(s.boats.reduce((n,b)=>n+b.passengers,0)>=4);s.end();assert.equal(s.nextRaid,300+roll*300);}
});

test('raiders spread among random targets and abandon destroyed buildings',()=>{
 const s=setup();s.phase='battle';for(const a of s.allies)a.hp=0;
 s.enemies=Array.from({length:12},()=>({role:'gnome',x:5,y:4,hp:100,damage:0,range:1,speed:1,cooldown:100,attack:0}));
 s.tick(.05);const targets=new Set(s.enemies.map(e=>e.raidTarget));assert.equal(targets.size,6);
 for(const b of targets)assert.equal(s.enemies.filter(e=>e.raidTarget===b).length,2);
 const lost=s.enemies[0].raidTarget;s.destroy(lost);s.tick(.05);assert.ok(s.enemies.every(e=>e.raidTarget!==lost));
 for(const b of s.buildings)if(!b.protected)s.destroy(b);s.tick(.05);
 assert.ok(s.enemies.every(e=>e.roam&&s.walkable(e.roam.x,e.roam.y)));
});

test('living invaders occupy unique cells throughout landing and movement',()=>{
 const s=setup(8);s.start();
 let landed=0;
 for(let i=0;i<1000;i++){
  s.tick(.05);
  const alive=s.enemies.filter(e=>e.hp>0),cells=alive.map(e=>Math.floor(e.x)+','+Math.floor(e.y));
  assert.equal(new Set(cells).size,cells.length,'overlap at tick '+i);
  landed=Math.max(landed,alive.length);
 }
 assert.ok(landed>=7);
});

test('player death returns a living Pawn at home and allows another combat class',()=>{
 const s=setup();s.start();s.phase='battle';s.boats=[];
 const church=s.buildings.find(b=>b.model==='Monastery');s.player.x=church.x+1.5;s.player.y=church.y+1.3;
 assert.equal(s.interact(church),'changed');s.player.hp=1;
 s.enemies=[{role:'gnome',x:s.player.x+.2,y:s.player.y,hp:100,damage:100,range:1,speed:0,cooldown:0,attack:0}];
 s.tick(.05);
 assert.equal(s.player.role,'pawn');assert.equal(s.player.hp,20);assert.equal(s.player.dead,false);assert.equal(s.player.attack,0);assert.equal(s.phase,'battle');
 const home=s.buildings.find(b=>b.protected&&b.model==='House1');assert.equal(s.player.x,home.x+home.width/2);assert.equal(s.player.y,home.y+1.3);
 assert.ok(s.effects.some(e=>e.kind==='dust'&&e.x===s.player.x));
 s.player.x=church.x+1.5;s.player.y=church.y+1.3;assert.equal(s.interact(church),'changed');assert.equal(s.player.role,'monk');assert.ok(s.player.hp>0);
});

test('victory resets every combat class to idle Pawn with Dust',()=>{
 for(const role of ['knight','lancer','archer','monk']){
  const s=setup();s.phase='battle';Object.assign(s.player,{role,attack:.5,attackDuration:.8,cooldown:1,animation:'attack',animTime:.3});
  s.enemies=[{role:'gnome',hp:0,x:5,y:5}];s.tick(.05);
  assert.equal(s.phase,'repair');assert.equal(s.player.role,'pawn');assert.equal(s.player.attack,0);assert.equal(s.player.cooldown,0);assert.equal(s.player.animation,'idle');assert.equal(s.player.hp,20);
  assert.ok(s.effects.some(e=>e.kind==='dust'&&e.x===s.player.x&&e.y===s.player.y));
 }
});

test('melee player attacks without nearby enemies while respecting cooldown and range',()=>{
 for(const role of ['knight','lancer']){
  const s=setup();s.phase='arrival';s.player.role=role;
  const far={role:'gnome',x:28,y:20,hp:100,landing:{time:0}};s.enemies=[far];
  s.playerAttack(far);assert.ok(s.player.attack>0);assert.ok(s.player.cooldown>0);assert.equal(far.hp,100);
  const shots=s.shots.length;s.playerAttack();assert.equal(s.shots.length,shots);
  if(role==='archer'||role==='monk'){assert.equal(shots,1);assert.equal(s.shots[0].target.visualOnly,true);}
 }
 const s=setup();s.phase='arrival';s.playerAttack();assert.equal(s.player.attack,0);
});

test('ranged classes require an explicitly clicked living enemy within range',()=>{
 for(const role of ['archer','monk']){
  const s=setup();s.phase='battle';s.player.role=role;
  const near={role:'gnome',x:s.player.x+1,y:s.player.y,hp:100},far={role:'gnome',x:28,y:20,hp:100};s.enemies=[near,far];
  s.playerAttack();assert.equal(s.shots.length,0);assert.equal(s.player.attack,0);
  s.playerAttack(far);assert.equal(s.shots.length,0);
  near.hp=0;s.playerAttack(near);assert.equal(s.shots.length,0);
  near.hp=100;near.landing={};s.playerAttack(near);assert.equal(s.shots.length,0);
  near.landing=null;s.playerAttack(near);assert.equal(s.shots.length,1);assert.equal(s.shots[0].target,near);assert.ok(s.player.attack>0);
 }
});

test('enemy victory sends survivors to their own boats with Dust before escaping',()=>{
 const s=setup();s.start();for(let i=0;i<200&&s.phase==='arrival';i++)s.tick(.05);
 for(const b of s.buildings)if(!b.protected)s.destroy(b);
 s.player.role='knight';s.tick(.05);assert.equal(s.phase,'retreat');assert.equal(s.player.role,'pawn');assert.equal(s.start(),false);
 const boats=[...s.boats],survivors=s.enemies.filter(e=>e.hp>0);assert.ok(survivors.length);
 for(let i=0;i<2000&&s.phase==='retreat';i++)s.tick(.05);
 assert.equal(s.phase,'repair');assert.ok(survivors.every(e=>e.embarked&&e.hidden));assert.ok(boats.every(b=>b.escapeDistance>=7));
 for(const boat of boats)assert.equal(boat.returned.length,survivors.filter(e=>e.boat===boat).length);
 assert.equal(s.enemies.length,0);assert.equal(s.boats.length,0);
});

test('player and allied monks take melee and ranged damage while casting',()=>{
 for(const player of [false,true])for(const role of ['gnome','yellow']){
  const s=setup();s.phase='battle';const monk=player?s.player:s.allies.find(a=>a.role==='monk');
  for(const a of s.allies)if(a!==monk){a.hp=0;a.dead=true;}
  Object.assign(monk,{role:'monk',x:14,y:11,hp:50,maxHp:50,attack:2,cooldown:2});
  if(!player){s.player.x=5;s.player.y=4;}
  s.enemies=[{role,x:14.7,y:11,hp:100,damage:3,range:role==='yellow'?4:1,speed:0,cooldown:0,attack:0}];
  for(let i=0;i<22;i++)s.tick(.05);
  assert.ok(monk.hp<50,role+' must damage '+(player?'player':'ally')+' monk');
 }
});

test('church monk can be killed and stays dead during the raid',()=>{
 const s=setup();s.phase='battle';const monk=s.allies.find(a=>a.role==='monk');
 for(const a of s.allies)if(a!==monk)a.hp=0;
 Object.assign(monk,{x:14,y:11,hp:2,attack:3});s.player.x=5;s.player.y=4;
 s.enemies=[{role:'gnome',x:14.7,y:11,hp:100,damage:3,range:1,speed:0,cooldown:0,attack:0}];
 s.tick(.05);assert.equal(monk.hp,0);assert.equal(monk.dead,true);assert.ok(s.effects.some(e=>e.kind==='dust'&&e.x===monk.x));
 for(let i=0;i<20;i++)s.tick(.05);assert.equal(monk.hp,0);
});

test('victory explodes each boat once and clears the fleet',()=>{
 const s=setup();s.start();const positions=s.boats.map(b=>({x:b.x,y:b.y}));s.phase='battle';s.enemies=[];s.tick(.05);
 assert.equal(s.phase,'repair');assert.equal(s.boats.length,0);
 const blasts=s.effects.filter(e=>e.kind==='explosion'&&e.water);assert.equal(blasts.length,positions.length);
 positions.forEach((p,i)=>{assert.equal(blasts[i].x,p.x);assert.equal(blasts[i].y,p.y);});
 s.tick(.05);assert.equal(s.effects.filter(e=>e.water).length,positions.length);
 for(let i=0;i<25;i++)s.tick(.05);assert.equal(s.effects.filter(e=>e.water).length,0);
});

 test('repair requires standing beside the building and stops when the player leaves',()=>{
 const c=vm.createContext({});for(const f of ['src/world/encounter.js','src/world/raid-simulation.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);
 const s=c.createRaidPreview(2,()=>.5);
 const b=s.buildings.find(b=>!b.protected);b.hp=10;b.fire=1;
 s.player.x=b.x+b.width/2;s.player.y=b.y+3;
 assert.equal(s.interact(b),'far');assert.equal(s.orderRepair(b),false);
 for(let i=0;i<60;i++)s.tick(.05);
 assert.equal(s.player.x,b.x+b.width/2);assert.equal(s.player.y,b.y+3);assert.equal(b.hp,10);
 s.player.y=b.y+1.3;assert.equal(s.interact(b),'repair');assert.equal(s.orderRepair(b),true);
 s.tick(.5);assert.equal(s.player.working,true);
 s.tick(.05,{x:0,y:1});for(let i=0;i<10;i++)s.tick(.05,{x:0,y:1});
 assert.equal(s.repair,null);assert.equal(s.player.working,false);assert.equal(b.hp,10);assert.equal(b.fire,1);
 s.player.hp=0;s.player.y=b.y+1.3;s.repair=b;s.tick(.05);assert.equal(s.repair,null);
 });
