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
