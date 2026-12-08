const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');

function horde(level,options={}){
 const context=vm.createContext({Math,Date,canStand:()=>true});
 vm.runInContext(fs.readFileSync('src/world/encounter.js','utf8'),context);
 return vm.runInContext(`(()=>{
  encounterRoutes=()=>({graph:new Map(Array.from({length:80},(_,i)=>[i,[]])),point:i=>({x:12+i%30,y:12+Math.floor(i/30)*3})});
  const map={spawn:{x:1,y:1},house:{x:1,y:1},tower:{x:45,y:45},stairs:[],desert:${options.desert!==false}};
  const encounter=createEncounter(map,{x:1,y:1},'knight',()=>{},{level:${level},boss:${Boolean(options.boss)}});
  return encounter.enemies.map(e=>e.kind);
 })()`,context);
}

test('desert hordes: snakes up to level 6, snakes and hyenas together from level 7, in hordes of the same size as the forest ones',()=>{
 for(const level of [5,6])assert.ok(horde(level).every(kind=>kind==='snake'),'level '+level);
 for(const level of [7,8,12]){
  for(let run=0;run<20;run++){const kinds=new Set(horde(level));assert.ok(kinds.has('snake')&&kinds.has('hyena')&&kinds.size===2,'level '+level);}
 }
 for(const level of [5,7,10]){
  const average=options=>Array.from({length:30},()=>horde(level,options).length).reduce((a,b)=>a+b)/30;
  assert.ok(Math.abs(average({})-average({desert:false}))<=.6,'level '+level);
  assert.ok(horde(level,{desert:false}).every(kind=>['gnome','yellowGnome'].includes(kind)));
 }
});

test('the desert boss is the minotaur with snakes and hyenas only; the forest boss stays the bear',()=>{
 assert.deepEqual([...horde(10,{boss:true})],['minotaur','snake','hyena','snake']);
 assert.deepEqual([...horde(5,{boss:true,desert:false})],['bear','gnome','yellowGnome']);
});

test('desert enemies hit harder and faster than the forest ones and pay more',()=>{
 const context=vm.createContext({});vm.runInContext(fs.readFileSync('src/world/encounter.js','utf8'),context);
 const types=vm.runInContext('enemyTypes',context);
 const cycle=e=>e.windup+e.impact+e.rest;
 for(const [tough,base] of [['snake','gnome'],['hyena','yellowGnome'],['minotaur','bear']]){
  const a=types[tough],b=types[base];
  assert.ok(a.damage>b.damage,tough+' damage');assert.ok(a.hp>b.hp,tough+' hp');
  assert.ok(cycle(a)<cycle(b),tough+' attack speed');
  assert.ok(a.coins>b.coins&&a.xp>b.xp,tough+' rewards');
 }
 assert.equal(types.hyena.ranged,true);
});

test('defeating the minotaur reports the boss checkpoint like the bear does',()=>{
 const context=vm.createContext({Math,Date,canStand:()=>true,resourceDropMotion:d=>d,connectedEdge:()=>true});
 vm.runInContext(fs.readFileSync('src/world/encounter.js','utf8'),context);
 const result=vm.runInContext(`(()=>{
  encounterRoutes=()=>({graph:new Map(Array.from({length:80},(_,i)=>[i,[]])),point:i=>({x:12+i%30,y:12+Math.floor(i/30)*3}),nearest:()=>0});
  const map={spawn:{x:1,y:1},house:{x:1,y:1},tower:{x:45,y:45},stairs:[],desert:true,heights:[],surface:[],decorations:[]};
  const defeated=[];
  const encounter=createEncounter(map,{x:1,y:1},'knight',()=>{},{level:10,boss:true,bossLevel:10,onDefeat:e=>defeated.push([e.kind,e.bossLevel,e.xp])});
  for(const enemy of encounter.enemies)enemy.hp=0;
  encounter.update(.05);
  return defeated;
 })()`,context);
 const boss=[...result].find(([kind])=>kind==='minotaur');
 assert.deepEqual([...boss],['minotaur',10,boss[2]]);
 assert.ok(boss[2]>=600);
 assert.ok([...result].filter(([kind])=>kind!=='minotaur').every(([,bossLevel])=>bossLevel===null));
});
