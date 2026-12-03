// Wooden hull bounds in tile units (sprite 158x128, anchor -80,-70).
function raidBoatFitsWater(map,x,y){
 const scenery=typeof oceanScenery==='function'?oceanScenery(map):null;
 const left=x-74/64+.04,right=x+68/64-.04,top=y-60/64+.04,bottom=y+40/64-.04;
 for(let row=Math.floor(top);row<=Math.floor(bottom);row++)for(let col=Math.floor(left);col<=Math.floor(right);col++)if(map.land[row]?.[col]||scenery?.solid.has(col+','+row))return false;
 return true;
}
function raidBoatDock(point,nx,ny){
 const reach=nx<0?68/64:nx>0?74/64:ny<0?40/64:60/64;
 return {x:point.x+nx*(.5+reach-2/64),y:point.y+ny*(.5+reach-2/64),landX:point.x,landY:point.y,nx,ny,tx:ny?1:0,ty:nx?1:0};
}
/* Adapter for raids on the real, persistent home map. */
function createHomeRaid(map,pawn,{level,construction,warehouse,inventory,notify}){
 let preparing=null,sim=null,timer=300+Math.random()*300,lastRole='pawn',visualClock=0,pendingRepair=null;
 const damaged=b=>b.kind==='house'&&b!==map.house&&b.color&&b.color!=='Black'&&((b.raidHp??60)<60||b.raidResidentDead);
 // Same reach rule as the simulation: one tile from the building's ground footprint.
 function nearHouse(house){const box=houseFootprint(house);return Math.hypot(pawn.x-Math.max(box.left,Math.min(box.right,pawn.x)),pawn.y-Math.max(box.top,Math.min(box.bottom,pawn.y)))<=1;}
 function clickedHouse(canvas,event){
  const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)*canvas.width/rect.width,y=(event.clientY-rect.top)*canvas.height/rect.height;
  return homes().filter(b=>b.kind==='house').map(b=>({b,model:getBuildingModel(b.model)})).filter(({b,model})=>{
   const p=canvas.worldToScreen({x:b.x+model.width/128,y:b.y+1});return Math.abs(x-p.x)<model.width/2&&y<p.y&&y>p.y-model.height;
  }).sort((a,b)=>b.b.y-a.b.y)[0]?.b||null;
 }
 function requestRepair(b){
  if(!sim.needsRepair(b))return false;
  sim.player.x=pawn.x;sim.player.y=pawn.y;
  if(!sim.canRepair(b)){notify('Aproxime-se da construção para reparar.');return true;}
  const panel=document.getElementById('raid-repair');pawn.pause();inventory.stop();panel.showModal();
  document.getElementById('raid-repair-confirm').onclick=()=>{inventory.stop();pawn.pause();sim.player.x=pawn.x;sim.player.y=pawn.y;sim.orderRepair(b);panel.close();};
  return true;
 }
 const active=()=>!!sim&&['arrival','battle','retreat'].includes(sim.phase);
 const homes=()=>map.decorations.filter(b=>b.kind==='house'||b.kind==='tower');
 function start(prepareOnly=false){
  if(preparing||active()||(!prepareOnly&&level()<3)||construction.job)return false;
  preparing=prepare(prepareOnly);inventory.stop();pawn.pause();return true;
 }
 function* prepare(prepareOnly=false){
  if(active()||(!prepareOnly&&level()<3)||construction.job)return false;
  updateHomeNpcs(map,pawn,0);
  const routes=yield* encounterRoutesIncremental(map),coast=[],size=map.land.length;
  for(const key of routes.graph.keys()){
   const p=routes.point(key);if((map.heights[Math.floor(p.y)]?.[Math.floor(p.x)]||0)!==0)continue;
   for(const [nx,ny] of [[-1,0],[1,0],[0,-1],[0,1]]){
    const dock=raidBoatDock(p,nx,ny);
    // Sweep the whole hull, not only its center, through the approach lane.
    let clear=true;for(let d=0;d<=8;d+=.25)if(!raidBoatFitsWater(map,dock.x+nx*d,dock.y+ny*d)){clear=false;break;}
    if(clear)coast.push(dock);
   }
  }
  const buildings=homes();
  if(!prepareOnly&&(!coast.length||!buildings.some(b=>b!==map.house&&b.kind!=='tower'&&b.color!=='Black'))){return false;}
  const clearMap={...map,sheep:[]},standCache=new Map(),edgeCache=new Map(),goals=new Map();
  const clearStep=(a,b)=>{
   const centered=[a.x,a.y,b.x,b.y].every(v=>v%1===.5);
   if(!centered)return npcStepClear(clearMap,a,b);
   const key=[a.x,a.y,b.x,b.y].join(',');if(!edgeCache.has(key))edgeCache.set(key,npcStepClear(clearMap,a,b));return edgeCache.get(key);
  };

  sim=createRaidPreview(level(),Math.random,{
   size,coast,boatClear:(x,y)=>raidBoatFitsWater(map,x,y),width:model=>getBuildingModel(model).width/64,
   layouts:buildings.map(b=>[b.model|| (b.kind==='tower'?'Tower':'House1'),b.color||'Black',b.x,b.y,b===map.house||b===map.tower||b.color==='Black']),
   walkable:(x,y)=>{if(x%1!==.5||y%1!==.5)return canStand(clearMap,{x,y},x,y);const key=x+','+y;if(!standCache.has(key))standCache.set(key,canStand(clearMap,{x,y},x,y));return standCache.get(key);},
   stepClear:clearStep,
   neighbors:p=>(routes.graph.get(routes.key(p.x,p.y))||[]).map(routes.point),
   goal:b=>{if(!goals.has(b))goals.set(b,routes.point(routes.nearest({x:b.x+b.width/2,y:b.y+1.2})));return goals.get(b);},
   footprint:b=>b.source?.kind==='house'?houseFootprint(b.source):null,
   onRestore:b=>{b.source.raidHp=b.hp;b.source.raidFire=false;b.source.raidResidentDead=false;construction.saveRaidState();},
   onDestroy:b=>{const house=buildings[b.id];if(house.model==='House3')warehouse.clear(house);construction.destroyByRaid(house);clearMap.decorations=map.decorations;standCache.clear();edgeCache.clear();},
  });
  for(const b of sim.buildings){b.source=buildings[b.id];if(b.resident){const npc=map.npcs.find(n=>n.home===b.source);if(npc){b.resident.x=npc.x;b.resident.y=npc.y;}if(b.source.raidResidentDead){b.resident.dead=true;b.resident.hp=0;}}b.hp=b.source.raidHp??b.maxHp;b.fire=b.source.raidFire||b.hp<b.maxHp?1:0;}
  Object.assign(sim.player,{x:pawn.x,y:pawn.y,facing:pawn.facing});
  if(prepareOnly){sim.phase='repair';return true;}
  if(!sim.start()){sim=null;return false;}
  inventory.stop();pawn.pause();return true;
 }
 function update(dt){
  visualClock+=dt;
  if(preparing){
   if(construction.job){preparing=null;pendingRepair=null;return;}
   const now=()=>typeof performance!=='undefined'?performance.now():Date.now(),deadline=now()+3;
   do{const result=preparing.next();if(result.done){preparing=null;break;}}while(now()<deadline);
   // The click that prepared the routes continues straight to the repair dialog.
   if(!preparing&&pendingRepair){const source=pendingRepair,b=sim?.buildings.find(item=>item.source===source);pendingRepair=null;if(b&&!active())requestRepair(b);}
   return;
  }
  if(!active()){
   if(sim&&!sim.repair){sim.clock+=dt;sim.effects=sim.effects.filter(e=>(e.time+=dt)<e.duration);}
   if(sim?.repair){inventory.stop();const p=sim.player;p.x=pawn.x;p.y=pawn.y;sim.level=2;sim.tick(dt);sim.level=level();pawn.face(p.facing);pawn.setRepairWork(p.working?p.workTime:null);if(!sim.repair){p.working=false;pawn.setRepairWork(null);pawn.pause();}}
   if(level()>=3&&!construction.job&&!sim?.repair){timer-=dt;if(timer<=0){timer=300+Math.random()*300;start();}}
   return;
  }
  const p=sim.player;const before={x:p.x,y:p.y};p.moving=Math.hypot(pawn.x-p.x,pawn.y-p.y)>.001;
  p.x=pawn.x;p.y=pawn.y;p.facing=pawn.facing;const moving=p.moving;sim.tick(dt);
  if(p.x!==pawn.x||p.y!==pawn.y)pawn.spawn({...map,spawn:{x:p.x,y:p.y}});
  p.moving=moving;p.animTime=(p.animTime||0)+(moving?dt:0);
  if(lastRole!==p.role){lastRole=p.role;pawn.setCharacter(p.role);showCharacterBanner(p.role);inventory.stop();}
  if(!active()){for(const b of sim.buildings)if(!b.ruined){b.source.raidHp=b.hp;b.source.raidFire=!!b.fire;b.source.raidResidentDead=!!b.resident?.dead;if(b.resident){const n=map.npcs.find(n=>n.home===b.source);if(n){n.x=b.resident.x;n.y=b.resident.y;}}}construction.saveRaidState();timer=300+Math.random()*300;}
 }
 function interact(canvas,event){
  if(preparing)return true;
  if(!sim){
   const house=clickedHouse(canvas,event);
   if(!house||!damaged(house))return false;
   if(!nearHouse(house)){notify('Aproxime-se da construção para reparar.');return true;}
   if(start(true))pendingRepair=house;return true;
  }
  const rect=canvas.getBoundingClientRect(),x=(event.clientX-rect.left)*canvas.width/rect.width,y=(event.clientY-rect.top)*canvas.height/rect.height;
  const enemy=sim.enemies.filter(e=>e.hp>0&&!e.hidden).map(e=>({e,p:canvas.worldToScreen(e)})).filter(v=>Math.hypot(x-v.p.x,y-v.p.y+25)<42).sort((a,b)=>Math.hypot(x-a.p.x,y-a.p.y)-Math.hypot(x-b.p.x,y-b.p.y))[0];
  if(enemy){sim.playerAttack(enemy.e);return true;}
  const b=sim.buildings.filter(b=>!b.ruined&&map.decorations.includes(b.source)).find(b=>{const p=canvas.worldToScreen({x:b.x+b.width/2,y:b.y+1});return Math.abs(x-p.x)<b.width*32&&y<p.y&&y>p.y-getBuildingModel(b.model).height;});
  if(b&&!active())return requestRepair(b);
  if(!active())return false;
  if(b){sim.player.x=pawn.x;sim.player.y=pawn.y;const result=sim.interact(b);if(result==='far')notify('Aproxime-se da construção.');return true;}
  sim.playerAttack();return true;
 }
 function drawActor(ctx,images,a,margin,tile){
  if(a.hidden||a.hp<=0)return;
  let sheet,frame;
  if(['gnome','yellow'].includes(a.role)){sheet=images[(a.role==='yellow'?'yellow':'gnome')+(a.attack>0?'Strike':a.moving?'Run':'Idle')];frame=a.role==='yellow'?raidYellowFrame(a,sheet.width/sheet.height,sim.clock):a.attack>0?Math.min(6,Math.floor((1-a.attack/.38)*7)):Math.floor(sim.clock*10);}
  else if(a===sim.player&&a.working){sheet=images.pawnBuild;frame=Math.floor((a.workTime||0)/.6*(sheet.width/sheet.height));}
  else if(a===sim.player&&a.guarding&&a.role==='knight'){sheet=images.knightGuard;frame=Math.floor(sim.clock*10);}
  else {sheet=a.attack>0?images[a===sim.player?a.role+'Attack':'raid'+a.color+a.role]:images[a===sim.player?a.role+(a.moving?'Run':'Idle'):'npc'+a.color+a.role+(a.moving?'Run':'Idle')];frame=a.attack>0?Math.floor((1-a.attack/a.attackDuration)*(sheet.width/sheet.height)):Math.floor(sim.clock*10);}
  if(!sheet)return;const size=sheet.height;frame=Math.min(sheet.width/size-1,Math.max(0,frame%(sheet.width/size)));
  const lift=mountainHeight(map,Math.floor(a.x),Math.floor(a.y),a.x-Math.floor(a.x));ctx.save();ctx.translate(margin+a.x*tile,margin+(a.y-lift)*tile);ctx.scale(a.facing||1,1);
  const crop=a.role==='yellow'?(a.attack>0&&[9,10].includes(frame%12)?104:120):size;
  if(a.hurt>0)ctx.globalAlpha=.55;
  ctx.drawImage(sheet,frame*size,0,crop,size,a.role==='yellow'?-58:-size/2,-size/2-27,crop,size);ctx.restore();
  if(sim.allies.includes(a)&&a.hp<a.maxHp){
   const x=margin+a.x*tile,y=margin+(a.y-lift)*tile-60;
   ctx.fillStyle='#342c30';ctx.fillRect(x-18,y,36,5);ctx.fillStyle='#85bb66';ctx.fillRect(x-17,y+1,34*Math.max(0,a.hp/a.maxHp),3);
  }
 }
 function nodes(){
  const node=(at,draw)=>({kind:'raidActor',x:at.x,y:at.y,drawRaid:draw});
  const fires=(sim?sim.buildings:homes().map(b=>({...b,width:getBuildingModel(b.model).width/64,fire:b.raidFire||(b.raidHp??60)<60}))).filter(b=>b.fire&&!b.ruined&&(!b.source||map.decorations.includes(b.source)));
  const fireNodes=[];
  for(const b of fires)for(let i=0;i<b.width;i++)fireNodes.push(node({x:b.x+i+.5,y:b.y+1},(ctx,img,m,t)=>{const sh=img.raidFire;ctx.drawImage(sh,Math.floor(visualClock*10+i)%8*64,0,64,64,m+(b.x+i)*t,m+(b.y-1)*t,64,128);}));
  if(!sim)return fireNodes;
  const result=(active()?[sim.player,...sim.allies,...sim.enemies]:[]).filter(a=>a.hp>0&&!a.hidden).map(a=>node(a,(ctx,img,m,t)=>drawActor(ctx,img,a,m,t)));
  for(const boat of sim.boats)if(!(boat.escapeDistance>=7))result.push({...node(boat,(ctx,img,m,t)=>{
   ctx.drawImage(img.raidBoat,Math.floor(sim.clock*10)%24*158,0,158,128,m+boat.x*t-80,m+boat.y*t-70,158,128);
   const riders=sim.phase==='retreat'?boat.returned||[]:boat.arrived?[]:boat.roles.slice(boat.unloaded);
   riders.forEach((role,i)=>{ctx.save();const x=m+boat.x*t+(i-1)*28,y=m+boat.y*t-10;ctx.translate(x,y);ctx.scale(.65,.65);drawActor(ctx,img,{role,hp:1,x:0,y:0,facing:1},0,0);ctx.restore();});
  }),kind:'raidBoat'});
  result.push(...fireNodes);
  for(const e of sim.effects){
   const at=e.kind==='monkEffect'&&e.target?e.target:e;
   result.push({...node(at,(ctx,img,m,t)=>{
    const sh=img[e.kind==='explosion'?'raidExplosion':e.kind],size=sh.height,frame=Math.max(0,Math.min(sh.width/size-1,Math.floor(e.time/e.duration*(sh.width/size))));
    const scale=e.water?1:e.kind==='monkEffect'?.375:e.kind==='explosion'?.65:1;
    const lift=e.water||map.heights[Math.floor(at.y)]?.[Math.floor(at.x)]===undefined?0:mountainHeight(map,Math.floor(at.x),Math.floor(at.y),at.x-Math.floor(at.x));
    ctx.drawImage(sh,frame*size,0,size,size,m+at.x*t-size*scale/2,m+(at.y-lift)*t-size*scale,size*scale,size*scale);
   }),kind:e.water?'raidBoat':'raidActor'});
  }
  for(const shot of sim.shots)if(shot.time>=shot.delay&&shot.kind!=='magic')result.push(node(shot,(ctx,img,m,t)=>{
   const progress=Math.max(0,Math.min(1,(shot.time-shot.delay)/shot.duration));
   const lift=map.heights[Math.floor(shot.y)]?.[Math.floor(shot.x)]===undefined?0:mountainHeight(map,Math.floor(shot.x),Math.floor(shot.y),shot.x-Math.floor(shot.x));
   if(shot.kind==='arrow'){
    const aim=shot.aim||shot.target,arc=4*progress*(1-progress)*100;
    ctx.save();ctx.translate(m+shot.x*t,m+(shot.y-lift)*t-arc);
    ctx.rotate(Math.atan2((aim.y-shot.fromY)*t-400*(1-2*progress),(aim.x-shot.fromX)*t));ctx.drawImage(img.arrow,-32,-32,64,64);ctx.restore();
   }else{ctx.fillStyle='#615b43';ctx.beginPath();ctx.arc(m+shot.x*t,m+(shot.y-lift)*t-12,6,0,Math.PI*2);ctx.fill();}
  }));
  return result;
 }
 return {start,update,interact,nodes,get preparing(){return !!preparing;},get active(){return active();},get sim(){return sim;},get repairing(){return !!sim?.repair;},get blocksMovement(){return !!sim?.repair||active()&&sim.player.attack>0&&['knight','lancer'].includes(sim.player.role);},attack:()=>sim?.playerAttack(),guard:value=>{if(sim)sim.player.guarding=value;}};
}
