const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');

function walked(mapExtras){
 const c=vm.createContext({});
 for(const f of ['world/buildings','world/collisions','actors/pawn-animation','actors/pawn'])vm.runInContext(fs.readFileSync('src/'+f+'.js','utf8'),c);
 const grid=v=>Array.from({length:30},()=>Array(30).fill(v));
 const map={surface:grid(true),heights:grid(0),decorations:[],sheep:[],stairs:[],...mapExtras};
 const pawn=c.createPawn({direction:[1,0],stop(){}});
 pawn.spawn({spawn:{x:5,y:5}});
 for(let i=0;i<10;i++)pawn.update(map,.05);
 return pawn.x-5;
}

test('a guarding knight walks slowly, in an adventure and during a raid at home',()=>{
 const run=walked({});
 assert.ok(run>1.8,'running distance '+run);
 const adventure=walked({encounter:{guarding:true}});
 assert.ok(Math.abs(adventure/run-.4)<.01,'adventure ratio '+adventure/run);
 assert.equal(walked({encounter:{guarding:false}}),run);
 const raid=walked({raid:{active:true,sim:{player:{guarding:true}}}});
 assert.ok(Math.abs(raid/run-.4)<.01,'raid ratio '+raid/run);
 assert.equal(walked({raid:{active:true,sim:{player:{guarding:false}}}}),run);
});
