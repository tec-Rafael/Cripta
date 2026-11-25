const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function setup(level=3){const c=vm.createContext({});for(const file of ['src/world/encounter.js','previews/raid-state.js'])vm.runInContext(fs.readFileSync(file,'utf8'),c);return c.createRaidPreview(level,()=>.5);}
test('raids start at level three, arrive by boat and scale with level',()=>{
 const low=setup(2);assert.equal(low.start(),false);assert.equal(low.nextRaid,900);
 const s=setup();assert.equal(s.allies.length,6);assert.equal(s.start(),true);assert.ok(s.boats.length>0);
 for(let i=0;i<200;i++)s.tick(.05);
 assert.equal(s.phase,'battle');assert.ok(s.enemies.some(e=>e.role==='yellow'));assert.ok(s.enemies.every(e=>e.role!=='bear'));
 const high=setup(8);high.start();assert.ok(high.boats.reduce((n,b)=>n+b.passengers,0)>s.enemies.length);
});
test('protected sites cannot be destroyed; warehouse loses stock and resident; manual repair restores resident',()=>{
 const s=setup();for(const b of s.buildings.filter(b=>b.protected)){assert.equal(s.destroy(b),false);assert.equal(b.hp,b.maxHp);}
 const w=s.buildings.find(b=>b.stock);s.destroy(w);assert.ok(Object.values(w.stock).every(n=>n===0));assert.equal(w.resident.dead,true);
 // Test manual reconstruction when there are no surviving villagers to help.
 for(const a of s.allies){a.hp=0;a.dead=true;}
 s.player.x=w.x+w.width/2;s.player.y=w.y+1.3;
 assert.equal(s.interact(w),'repair');assert.equal(s.orderRepair(w),true);
 for(let i=0;i<140;i++)s.tick(.05);
 assert.equal(w.ruined,false);assert.equal(w.resident.dead,false);assert.equal(w.hp,w.maxHp);assert.ok(Object.values(w.stock).every(n=>n===0));
});
test('class switching uses dust, monastic defenders cause damage, end returns player to Pawn',()=>{
 const s=setup();s.start();const b=s.buildings.find(b=>b.model==='Monastery');s.player.x=b.x+1.5;s.player.y=b.y+1.3;
 assert.equal(s.interact(b),'changed');assert.equal(s.player.role,'monk');assert.ok(s.effects.some(e=>e.kind==='dust'));
 s.phase='battle';s.boats=[];s.enemies=[{role:'gnome',x:s.player.x+1,y:s.player.y,hp:50,damage:0,range:1,speed:0,cooldown:10}];
 s.playerAttack(s.enemies[0]);for(let i=0;i<10;i++)s.tick(.05);assert.ok(s.enemies[0].hp<50);
 s.end();assert.equal(s.player.role,'pawn');assert.ok(s.nextRaid>=600&&s.nextRaid<=1200);
});
test('surviving villagers rebuild automatically after the raid',()=>{
 const s=setup(),b=s.buildings.find(b=>b.model==='Archery');s.destroy(b);s.end();
 const worker=s.allies.find(a=>a.role==='pawn'&&a.hp>0);worker.x=b.x+b.width/2;worker.y=b.y+1.3;
 for(let i=0;i<150;i++)s.tick(.05);
 assert.equal(b.ruined,false);assert.equal(b.resident.dead,false);
});
