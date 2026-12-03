const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('real home map supports coastal raids, class switching, destruction and rendering',async()=>{
 const c=vm.createContext({showCharacterBanner(){}});
 for(const file of ['world/ocean-scenery','world/buildings','world/collisions','world/map-generator','world/encounter','actors/home-npcs','world/raid-simulation','world/home-raid'])vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),c);
 vm.runInContext(`
 const map=MapGenerator.generateHome();map.name='Lar';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const house={kind:'house',model:'Monastery',color:'Blue',x:map.spawn.x+4,y:map.spawn.y,hill:0};
 map.decorations.push(house);
 const pawn={...map.spawn,facing:1,setRepairWork(time){this.repairTime=time;},relocate(x,y){this.x=x;this.y=y;},face(x){this.facing=x;},pause(){},setCharacter(id){this.character=id;},spawn(m){this.x=m.spawn.x;this.y=m.spawn.y;}};
 const lost=[],cleared=[],messages=[];
 const raid=createHomeRaid(map,pawn,{level:()=>3,inventory:{stop(){}},construction:{saveRaidState(){},destroyByRaid(h){lost.push(h);map.decorations=map.decorations.filter(b=>b!==h);}},warehouse:{clear(h){cleared.push(h);}},notify:t=>messages.push(t)});
 map.raid=raid;globalThis.started=raid.start();globalThis.messages=messages;
 globalThis.raid=raid;globalThis.map=map;globalThis.pawn=pawn;
 `,c);
 assert.equal(c.started,true,JSON.stringify(c.messages));
 assert.equal(c.raid.preparing,true);
 for(let i=0;i<1000&&c.raid.preparing;i++)c.raid.update(.025);
 assert.equal(c.raid.preparing,false);
 assert.ok(c.raid.sim.boats.length);assert.ok(c.raid.sim.boats.every(b=>Math.abs(b.dock.landX-b.dock.x)>0||Math.abs(b.dock.landY-b.dock.y)>0));
 const images={};c.Image=class{set src(src){assert.ok(fs.existsSync(src),src);this.width=1536;this.height=192;this.onload();}};
 vm.runInContext(fs.readFileSync('src/assets.js','utf8'),c);Object.assign(images,await c.loadImages());
 const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 for(let i=0;i<180;i++){c.raid.update(.05);for(const boat of c.raid.sim.boats)assert.equal(c.raidBoatFitsWater(c.map,boat.x,boat.y),true);for(const node of c.raid.nodes())node.drawRaid(ctx,images,64,64);}
 assert.ok(c.raid.sim.enemies.length>0);
 const building=c.raid.sim.buildings.find(b=>!b.protected);
 c.raid.sim.end();building.hp=10;building.fire=1;building.source.raidHp=10;building.source.raidFire=true;
 const fireFrames=[];const fireCtx=new Proxy({drawImage(image,...args){if(image===images.raidFire)fireFrames.push(args[0]);}},{get:(obj,key)=>obj[key]||(()=>{}),set:()=>true});
 for(const n of c.raid.nodes())n.drawRaid(fireCtx,images,64,64);const firstFire=fireFrames[0];fireFrames.length=0;c.raid.update(.2);
 for(const n of c.raid.nodes())n.drawRaid(fireCtx,images,64,64);assert.ok(fireFrames.length>0);assert.notEqual(fireFrames[0],firstFire);
 // Repairs only start beside the building and never move the player.
 assert.equal(c.raid.sim.orderRepair(building),false);
 const box=c.houseFootprint(building.source);c.pawn.x=(box.left+box.right)/2;c.pawn.y=box.bottom+.8;
 c.raid.sim.player.x=c.pawn.x;c.raid.sim.player.y=c.pawn.y;
 assert.equal(c.raid.sim.orderRepair(building),true);
 const spot={x:c.pawn.x,y:c.pawn.y};
 let worked=false;const workTimes=[];
 for(let i=0;i<2400&&c.raid.repairing;i++){c.raid.update(.05);worked ||= c.raid.sim.player.working;if(c.raid.sim.player.working)workTimes.push(c.raid.sim.player.workTime);assert.equal(c.pawn.repairTime,c.raid.sim.player.working?c.raid.sim.player.workTime:null);assert.deepEqual({x:c.pawn.x,y:c.pawn.y},spot);}
 assert.equal(c.pawn.repairTime,null);
 assert.equal(c.raid.nodes().some(n=>n.x===building.x+.5&&n.y===building.y+1),false);
 assert.ok(workTimes.length>2);assert.ok(workTimes.every((t,i)=>i===0||t>workTimes[i-1]));assert.equal(worked,true);assert.equal(c.raid.repairing,false);assert.equal(building.hp,60);assert.equal(building.fire,0);assert.equal(building.source.raidFire,false);assert.equal(c.raid.sim.player.working,false);
 c.raid.sim.destroy(building);assert.ok(!c.map.decorations.includes(building.source));
});

test('boat hull docks against every coast and rejects neighboring land',()=>{
 const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/world/home-raid.js','utf8'),c);
 for(const [nx,ny] of [[-1,0],[1,0],[0,-1],[0,1]]){
  const map={land:Array.from({length:20},(_,y)=>Array.from({length:20},(_,x)=>nx<0?x>=10:nx>0?x<=10:ny<0?y>=10:y<=10))};
  const d=c.raidBoatDock({x:10.5,y:10.5},nx,ny);assert.ok(c.raidBoatFitsWater(map,d.x,d.y));
  assert.equal(c.raidBoatFitsWater(map,d.x-nx*.2,d.y-ny*.2),false);
  for(let n=0;n<=8;n+=.25)assert.ok(c.raidBoatFitsWater(map,d.x+nx*n,d.y+ny*n));
 }
});

test('repair renders the original Pawn hammer animation and returns to idle',()=>{
 const c=vm.createContext({mountainHeight:()=>0});
 for(const f of ['src/actors/pawn-animation.js','src/actors/pawn.js'])vm.runInContext(fs.readFileSync(f,'utf8'),c);
 const pawn=c.createPawn({stop(){},direction:[0,0]});
 pawn.spawn({spawn:{x:2,y:2}});pawn.setCharacter('pawn');
 const hammer={width:1152,height:192},idle={width:1152,height:192};
 const images={pawnBuild:hammer,pawnIdle:idle},calls=[];
 const ctx={save(){},restore(){},translate(){},scale(){},drawImage(...args){calls.push(args);}};
 for(const t of [.01,.15,.25,.35,.45,.55,.65]){pawn.setRepairWork(t);pawn.draw(ctx,images,{},0,64);}
 assert.ok(calls.every(call=>call[0]===hammer));
 assert.equal(new Set(calls.map(call=>call[1])).size,6);
 pawn.setRepairWork(null);pawn.draw(ctx,images,{},0,64);
 assert.equal(calls.at(-1)[0],idle);
});
