const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
test('camera keeps Pawn centered at every island edge on desktop, mobile and zoomed out',()=>{
 const ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 const c=vm.createContext({MapGenerator:{size:50},mountainHeight:()=>0,rockFootprint:()=>({y:0,ry:0})});
 vm.runInContext(fs.readFileSync('src/render/scene.js','utf8'),c);
 const grid=()=>Array.from({length:50},()=>Array(50).fill(0));
 const map={surface:grid(),dry:grid(),raised:grid(),paths:grid(),heights:grid(),layers:[],stairs:[],decorations:[],sheep:[],npcs:[],theme:0};
 const images=new Proxy({},{get:()=>({width:192,height:192})});
 for(const [width,height] of [[1280,720],[390,844]])for(const zoom of [1,.7]){
  const canvas={clientWidth:width,clientHeight:height,viewZoom:zoom,getContext:()=>ctx,getBoundingClientRect:()=>({left:0,top:0,width,height})};
  const draw=c.createScene(canvas,images,{matches:false});
  for(const [x,y] of [[.5,.5],[49.5,.5],[.5,49.5],[49.5,49.5]]){
   const pawn={x,y,depth:()=>y,draw(){}};draw(map,pawn,100);
   const screen=canvas.worldToScreen(pawn);assert.ok(Math.abs(screen.x-canvas.width/2)<=.5);assert.ok(Math.abs(screen.y-canvas.height/2)<=.5);
   const world=canvas.screenToWorld(screen);assert.equal(world.x,x);assert.equal(world.y,y);
   assert.doesNotThrow(()=>canvas.worldToScreen({x:-3,y:-4}));
  }
 }
});

test('ocean clouds move beyond the island and respect reduced motion',()=>{
 const clouds=[],cloud={width:288,height:128};
 const ctx=new Proxy({drawImage(image,...args){if(image===cloud)clouds.push(args);}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
 const c=vm.createContext({MapGenerator:{size:50},mountainHeight:()=>0});vm.runInContext(fs.readFileSync('src/render/scene.js','utf8'),c);
 const grid=()=>Array.from({length:50},()=>Array(50).fill(0));
 const map={surface:grid(),dry:grid(),raised:grid(),paths:grid(),heights:grid(),layers:[],stairs:[],decorations:[],sheep:[],npcs:[],theme:0};
 const canvas={clientWidth:1280,clientHeight:720,getContext:()=>ctx},images=new Proxy({cloud},{get:(o,k)=>o[k]||{width:192,height:192}}),pawn={x:49.5,y:49.5,depth:()=>49.5,draw(){}};
 const motion={matches:false},draw=c.createScene(canvas,images,motion);draw(map,pawn,0);const first=clouds.map(a=>a[0]);assert.ok(first.some(x=>x>3200));
 clouds.length=0;draw(map,pawn,1000);assert.notDeepEqual(clouds.map(a=>a[0]),first);
 motion.matches=true;clouds.length=0;draw(map,pawn,2000);const still=clouds.map(a=>a[0]);clouds.length=0;draw(map,pawn,4000);assert.deepEqual(clouds.map(a=>a[0]),still);
});

test('raid boats float over rocks in the water instead of under them',()=>{
 const rock={width:1024,height:64},order=[];
 const ctx=new Proxy({drawImage(image){if(image===rock)order.push('rock');}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
 const c=vm.createContext({MapGenerator:{size:50},mountainHeight:()=>0,rockFootprint:()=>({y:0,ry:0})});
 vm.runInContext(fs.readFileSync('src/render/scene.js','utf8'),c);
 const grid=v=>Array.from({length:50},()=>Array(50).fill(v));
 const map={surface:grid(0),dry:grid(0),raised:grid(0),paths:grid(0),heights:grid(0),layers:[],stairs:[],sheep:[],npcs:[],theme:0,
  decorations:[{kind:'waterRock',x:25,y:25,phase:0}],
  raid:{nodes:()=>[{kind:'raidBoat',x:25,y:25,drawRaid(){order.push('boat');}}]}};
 const pawn={x:25,y:25,depth:()=>25,draw(){}};
 const images=new Proxy({waterRock:rock},{get:(o,k)=>o[k]||{width:192,height:192}});
 c.createScene({clientWidth:1280,clientHeight:720,getContext:()=>ctx},images,{matches:true})(map,pawn,0);
 assert.deepEqual(order,['rock','boat']);
});

test('clouds are drawn over the land and the actors, as the last world layer',()=>{
 const cloud={width:288,height:128},order=[];
 const ctx=new Proxy({drawImage(image){order.push(image===cloud?'cloud':'world');}},{get:(o,k)=>o[k]||(()=>{}),set:()=>true});
 const c=vm.createContext({MapGenerator:{size:50},mountainHeight:()=>0,rockFootprint:()=>({y:0,ry:0}),resourceDropMotion:d=>d});
 vm.runInContext(fs.readFileSync('src/render/scene.js','utf8'),c);
 const grid=v=>Array.from({length:50},()=>Array(50).fill(v));
 const map={surface:grid(1),dry:grid(1),raised:grid(0),paths:grid(0),heights:grid(0),layers:[],stairs:[],decorations:[],sheep:[],npcs:[],theme:0};
 const pawn={x:25,y:25,depth:()=>25,draw(){order.push('pawn');}};
 const images=new Proxy({cloud},{get:(o,k)=>o[k]||{width:192,height:192}});
 c.createScene({clientWidth:1280,clientHeight:720,getContext:()=>ctx},images,{matches:true})(map,pawn,0);
 const first=order.indexOf('cloud');
 assert.ok(first>order.lastIndexOf('world'),'land is drawn before the clouds');
 assert.ok(first>order.indexOf('pawn'),'the player is drawn before the clouds');
 assert.ok(order.slice(first).every(kind=>kind==='cloud'));
});
