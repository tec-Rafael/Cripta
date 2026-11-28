const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('real home map supports coastal raids, class switching, destruction and rendering',async()=>{
 const c=vm.createContext({showCharacterBanner(){}});
 for(const file of ['world/buildings','world/collisions','world/map-generator','world/encounter','actors/home-npcs','world/raid-simulation','world/home-raid'])vm.runInContext(fs.readFileSync('src/'+file+'.js','utf8'),c);
 vm.runInContext(`
 const map=MapGenerator.generateHome();map.name='Lar';map.dry=map.land.map((row,y)=>row.map((v,x)=>v&&!map.pools[y][x]));
 const house={kind:'house',model:'Monastery',color:'Blue',x:map.spawn.x+4,y:map.spawn.y,hill:0};
 map.decorations.push(house);
 const pawn={...map.spawn,facing:1,pause(){},setCharacter(id){this.character=id;},spawn(m){this.x=m.spawn.x;this.y=m.spawn.y;}};
 const lost=[],cleared=[],messages=[];
 const raid=createHomeRaid(map,pawn,{level:()=>3,inventory:{stop(){}},construction:{saveRaidState(){},destroyByRaid(h){lost.push(h);map.decorations=map.decorations.filter(b=>b!==h);}},warehouse:{clear(h){cleared.push(h);}},notify:t=>messages.push(t)});
 map.raid=raid;globalThis.started=raid.start();globalThis.messages=messages;
 globalThis.raid=raid;globalThis.map=map;globalThis.pawn=pawn;
 `,c);
 assert.equal(c.started,true,JSON.stringify(c.messages));
 assert.ok(c.raid.sim.boats.length);assert.ok(c.raid.sim.boats.every(b=>Math.abs(b.dock.landX-b.dock.x)>0||Math.abs(b.dock.landY-b.dock.y)>0));
 const images={};c.Image=class{set src(src){assert.ok(fs.existsSync(src),src);this.width=1536;this.height=192;this.onload();}};
 vm.runInContext(fs.readFileSync('src/assets.js','utf8'),c);Object.assign(images,await c.loadImages());
 const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 for(let i=0;i<180;i++){c.raid.update(.05);for(const node of c.raid.nodes())node.drawRaid(ctx,images,64,64);}
 assert.ok(c.raid.sim.enemies.length>0);
 const building=c.raid.sim.buildings.find(b=>!b.protected);c.raid.sim.destroy(building);assert.ok(!c.map.decorations.includes(building.source));
});
