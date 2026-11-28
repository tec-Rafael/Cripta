const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('ocean decorations remain stable, isolated and outside navigable island',()=>{
 const c=vm.createContext({});vm.runInContext(fs.readFileSync('src/world/ocean-scenery.js','utf8'),c);
 for(const name of ['Lar','Aventura']){
  const map={name,theme:1,land:Array.from({length:50},(_,y)=>Array.from({length:50},(_,x)=>x>4&&x<45&&y>4&&y<45))};
  const before=JSON.stringify(map.land),scenery=c.oceanScenery(map);assert.ok(scenery.tiles.size>scenery.rocks.length*2);assert.ok(scenery.rocks.length>0);
  assert.equal(c.oceanScenery(map),scenery);assert.equal(JSON.stringify(map.land),before);
  for(const key of scenery.solid){const [x,y]=key.split(',').map(Number);for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)assert.ok(!map.land[y+dy]?.[x+dx]);}
  assert.deepEqual([...c.oceanScenery({...map,oceanScenery:null}).solid],[...scenery.solid]);
 }
});
