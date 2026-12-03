// Shared sprite timing for yellow gnomes on land and aboard boats.
function raidYellowFrame(actor,frameCount,time=0){
 if(frameCount<1)return 0;
 if(actor.attack>0){
  const config=enemyTypes.yellowGnome,preparation=config.windup+config.impact;
  const elapsed=Math.max(0,(actor.attackDuration||preparation+config.rest)-actor.attack);
  const frame=elapsed<preparation?Math.min(8,Math.floor(elapsed/preparation*9)):9+Math.min(2,Math.floor((elapsed-preparation)/config.rest*3));
  return Math.min(frameCount-1,frame);
 }
 return Math.floor((actor.animTime??time)*10)%frameCount;
}
/* Shared raid simulation; world collision and persistence enter through options. */
function createRaidPreview(level=3,random=Math.random,options={}){
 const roles={House1:'pawn',House2:'pawn',House3:'pawn',Monastery:'monk',Archery:'archer',Barracks:'lancer',Castle:'knight'};
 let previousDocks=[];
 const sim={level,phase:'peace',clock:0,nextRaid:300+random()*300,boats:[],enemies:[],allies:[],effects:[],shots:[],message:'',buildings:[],player:{x:12,y:10,role:'pawn',color:'Black',hp:20,maxHp:20,facing:1,moving:false,attack:0,cooldown:0},repair:null};
 const layouts=options.layouts||[['House1','Black',11,7,true],['Tower','Black',6,5,true],['House1','Blue',9,13,false],['House3','Yellow',17,14,false],['Monastery','Blue',16,7,false],['Archery','Red',23,8,false],['Barracks','Purple',22,16,false],['Castle','Yellow',8,19,false]];
 const widths={House1:2,House3:2,Tower:2,Monastery:3,Archery:3,Barracks:3,Castle:5};
 const stats=role=>role==='pawn'?{hp:20,damage:0,range:0,interval:1}:scaledClass(role,sim.level);
 function assign(actor,role){actor.role=role;const s=stats(role);actor.hp=s.hp;actor.maxHp=s.hp;}
 for(const [model,color,x,y,protectedSite] of layouts){
  const b={id:sim.buildings.length,model,color,x,y,width:options.width?.(model)||widths[model],protected:protectedSite,hp:60,maxHp:60,fire:0,ruined:false,stock:model==='House3'?{wood:20,stone:20,gold:20,coins:20}:null};sim.buildings.push(b);
  if(!protectedSite&&model!=='House3'&&roles[model]){const a={x:x+b.width/2,y:y+1.3,role:roles[model],color,home:b,hp:1,facing:1,cooldown:0,attack:0,moving:false,dead:false};assign(a,a.role);sim.allies.push(a);b.resident=a;}
 }
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 const base=b=>({x:b.x+b.width/2,y:b.y+.5});
 function effect(kind,at){if(kind==='monkEffect')sim.effects=sim.effects.filter(e=>e.kind!==kind||e.target!==at);sim.effects.push({kind,x:at.x,y:at.y,target:kind==='monkEffect'?at:null,time:0,duration:kind==='explosion'?1:.65});}
 function walkable(x,y){if(options.walkable)return options.walkable(x,y);return x>=4.3&&x<=28.5&&y>=3&&y<=20.5&&!sim.buildings.some(b=>!b.ruined&&x>b.x-.18&&x<b.x+b.width+.18&&y>b.y-.15&&y<b.y+.85);}
 // Reserve occupied cells, including enemies still appearing inside Dust.
 function enemyCellFree(actor,x,y){
  return !sim.enemies.some(other=>other!==actor&&other.hp>0&&!other.embarked&&Math.floor(other.x)===Math.floor(x)&&Math.floor(other.y)===Math.floor(y));
 }
 function landingCell(dock){
  const candidates=[];
  for(let y=.5;y<(options.size||21);y++)for(let x=.5;x<(options.size||29);x++){
   const d=Math.hypot(x-dock.landX,y-dock.landY);
   if(d<=3&&walkable(x,y)&&enemyCellFree(null,x,y))candidates.push({x,y,d});
  }
  candidates.sort((a,b)=>a.d-b.d);
  return candidates[0];
 }
 function path(actor,target){
  const occupied=sim.enemies.includes(actor)?new Set(sim.enemies.filter(e=>e!==actor&&e.hp>0&&!e.embarked).map(e=>Math.floor(e.y)*(options.size||30)+Math.floor(e.x))):null;
  const start={x:Math.floor(actor.x)+.5,y:Math.floor(actor.y)+.5},queue=[start],parents=new Map(),key=p=>Math.floor(p.y)*(options.size||30)+Math.floor(p.x);parents.set(key(start),null);
  let best=start;
  for(let i=0;i<queue.length;i++){
   const p=queue[i];if(distance(p,target)<distance(best,target))best=p;if(distance(p,target)<.8){best=p;break;}
   const neighbors=options.neighbors?options.neighbors(p):[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:p.x+dx,y:p.y+dy}));
   for(const n of neighbors){if(parents.has(key(n))||occupied?.has(key(n)))continue;
    if(!options.neighbors&&(!walkable(n.x,n.y)||!walkable((p.x+n.x)/2,(p.y+n.y)/2)||(options.stepClear&&!options.stepClear(p,n))))continue;
    parents.set(key(n),p);queue.push(n);
   }
  }
  const out=[];for(let p=best;p&&key(p)!==key(start);p=parents.get(key(p)))out.unshift(p);return out;
 }
 function move(actor,target,speed,dt){
  actor.repath=(actor.repath||0)-dt;
  if(!actor.path||actor.repath<=0||(!actor.path.length&&!sim.enemies.includes(actor))){actor.path=path(actor,target);actor.repath=.8;}
  const to=actor.path[0];if(!to)return;
  const dx=to.x-actor.x,dy=to.y-actor.y,d=Math.hypot(dx,dy),step=Math.min(d,speed*dt);
  if(d<.08){actor.path.shift();return;}
  const x=actor.x+dx/d*step,y=actor.y+dy/d*step;
  if(walkable(x,y)&&(!options.stepClear||options.stepClear(actor,{x,y}))&&(!sim.enemies.includes(actor)||enemyCellFree(actor,x,y))){actor.x=x;actor.y=y;actor.facing=Math.sign(dx)||actor.facing;actor.moving=true;}else actor.path=[];
 }
 function destroy(b){
  if(b.protected||b.ruined)return false;
  if(sim.repair===b)sim.repair=null;
  b.hp=0;b.ruined=true;b.collapseUntil=sim.clock+.45;b.fire=0;if(b.stock)for(const k in b.stock)b.stock[k]=0;
  options.onDestroy?.(b);
  effect('explosion',base(b));if(b.resident&&!b.resident.dead){b.resident.dead=true;b.resident.hp=0;effect('dust',b.resident);}
  return true;
 }
 function damage(target,amount){
  if(target.model){if(target.protected||target.ruined)return;target.hp=Math.max(0,target.hp-amount);target.hurt=.2;target.fire=1;target.lastHit=sim.clock;return;}
  if(target===sim.player&&target.role==='knight'&&target.guarding)return;
  if(target.hp<=0||(target===sim.player&&sim.clock<(target.respawnUntil||0)))return;target.hp=Math.max(0,target.hp-amount);target.hurt=.2;
  if(!target.hp){
   effect('dust',target);
   if(target===sim.player){
    const home=sim.buildings.find(b=>b.protected&&b.model==='House1');
    assign(target,'pawn');target.dead=false;target.attack=0;target.cooldown=0;target.path=[];target.moving=false;target.working=false;target.animTime=0;target.animation='idle';sim.repair=null;
    target.x=home.x+home.width/2;target.y=home.y+1.3;
    // Discard pending casts and hits from the defeated incarnation.
    sim.shots=sim.shots.filter(shot=>shot.source!==target&&shot.target!==target);
    target.respawnUntil=sim.clock+1;effect('dust',target);
    sim.message='Você voltou como camponês. Aproxime-se de uma construção para escolher sua classe novamente.';
   }else target.dead=true;
  }
 }
 function attack(actor,target,config){
  if(actor.cooldown>0||actor.attack>0)return;
  if(!target&&actor===sim.player)target={x:actor.x+actor.facing*config.range,y:actor.y,hp:1,visualOnly:true};
  if(!target||target.hp<=0&&!target.model)return;
  actor.cooldown=config.interval||1;actor.attackDuration=actor.role==='yellow'?(enemyTypes.yellowGnome.windup+enemyTypes.yellowGnome.impact+enemyTypes.yellowGnome.rest):actor.role==='monk'?.8:.38;actor.attack=actor.attackDuration;actor.facing=Math.sign(target.x-actor.x)||actor.facing;
  // Only shooters launch projectiles; long melee reach (lancer) still strikes directly.
  if(['archer','monk','yellow'].includes(actor.role))sim.shots.push({x:actor.x,y:actor.y,fromX:actor.x,fromY:actor.y,source:actor,target,damage:config.damage,time:0,delay:actor.role==='yellow'?(enemyTypes.yellowGnome.windup+enemyTypes.yellowGnome.impact):actor.role==='monk'?.35:.18,duration:.4,kind:actor.role==='monk'?'magic':actor.role==='yellow'?'acorn':'arrow'});
  else if(!target.visualOnly)damage(target,config.damage);
 }
 function start(){
  if(options.canStart&&!options.canStart())return false;
  if(sim.level<3||['arrival','battle','retreat'].includes(sim.phase))return false;
  sim.phase='arrival';sim.enemies=[];sim.boats=[];sim.repair=null;sim.message='';
  const count=Math.min(14,3+Math.floor(sim.level/2)+Math.floor(random()*3));
  // Pick only coast sites with three clear landing positions; keep boats separated.
  const coast=[];
  // Hull extents in rendered pixels (79x64 sprite, anchor -40,-35).
  // Dock the wooden hull against the shore with a 2px overlap, not its center.
  const contact={west:4-(34-2)/32,east:29+(37-2)/32,north:3-(20-2)/32,south:21+(30-2)/32};
  for(let y=4.5;y<=19.5;y+=1.5){
   coast.push({side:'west',x:contact.west,y,landX:4.7,landY:y,nx:-1,ny:0,tx:0,ty:1});
   coast.push({side:'east',x:contact.east,y,landX:28.2,landY:y,nx:1,ny:0,tx:0,ty:1});
  }
  for(let x=5.5;x<=27;x+=1.5){
   coast.push({side:'north',x,y:contact.north,landX:x,landY:3.5,nx:0,ny:-1,tx:1,ty:0});
   coast.push({side:'south',x,y:contact.south,landX:x,landY:20.2,nx:0,ny:1,tx:1,ty:0});
  }
  let candidates=(options.coast||coast).filter(site=>[-.45,0,.45].every(offset=>walkable(site.landX+site.tx*offset,site.landY+site.ty*offset)));
  const fresh=candidates.filter(site=>previousDocks.every(old=>Math.hypot(site.x-old.x,site.y-old.y)>2));
  if(fresh.length>=Math.ceil(count/3))candidates=fresh;
  for(let i=0;i<Math.ceil(count/3)&&candidates.length;i++){
   const dock=candidates[Math.floor(random()*candidates.length)],passengers=Math.min(3,count-i*3);
   const roles=Array.from({length:passengers},(_,j)=>sim.level>=3&&(j===1||random()<.25)?'yellow':'gnome');
   sim.boats.push({x:dock.x+dock.nx*(5+i*.5),y:dock.y+dock.ny*(5+i*.5),dock,roles,passengers,arrived:false,index:i,unloaded:0,dockTime:0});
   candidates=candidates.filter(site=>Math.hypot(site.x-dock.x,site.y-dock.y)>=3);
  }
  if(!sim.boats.length){sim.phase='peace';sim.nextRaid=60;return false;}
  previousDocks=sim.boats.map(boat=>({...boat.dock}));
  return true;
 }
 function resetPlayer(){effect('dust',sim.player);assign(sim.player,'pawn');Object.assign(sim.player,{dead:false,path:[],attack:0,attackDuration:0,cooldown:0,moving:false,working:false,animTime:0,animation:'idle',respawnUntil:0});}
 function retreat(){
  sim.phase='retreat';sim.shots=[];sim.repair=null;resetPlayer();
  sim.message='';
  for(const boat of sim.boats){boat.returned=[];boat.escapeDistance=0;boat.escapeWait=0;}
  for(const enemy of sim.enemies){enemy.attack=0;enemy.path=[];enemy.repath=0;}
 }
 function retreatTick(dt){
  for(const enemy of sim.enemies.filter(e=>e.hp>0&&!e.embarked)){
   const boat=enemy.boat;if(!boat)continue;
   const shore={x:boat.dock.landX,y:boat.dock.landY};
   if(distance(enemy,shore)<=1.2){
    effect('dust',enemy);effect('dust',boat);enemy.embarked=true;enemy.hidden=true;enemy.moving=false;enemy.path=[];
    boat.returned.push(enemy.role);boat.escapeWait=.65;
   }else move(enemy,shore,enemy.speed,dt);
  }
  for(const boat of sim.boats){
   if(sim.enemies.some(e=>e.boat===boat&&e.hp>0&&!e.embarked))continue;
   boat.escapeWait=Math.max(0,boat.escapeWait-dt);if(boat.escapeWait>0)continue;
   const step=2.2*dt,x=boat.x+boat.dock.nx*step,y=boat.y+boat.dock.ny*step;if(options.boatClear&&!options.boatClear(x,y))continue;boat.x=x;boat.y=y;boat.escapeDistance+=step;
  }
  if(sim.boats.every(b=>b.escapeDistance>=7)){end();sim.message='';}
 }
 function end(victory=false){if(victory)for(const boat of sim.boats)sim.effects.push({kind:'explosion',x:boat.x,y:boat.y,time:0,duration:1,water:true});for(const a of sim.allies){if(a.hidden&&a.hp>0){a.hidden=false;a.x=a.home.x+a.home.width/2;a.y=a.home.y+1.3;}}sim.shots=[];sim.phase='repair';sim.enemies=[];sim.boats=[];if(sim.player.role!=='pawn')resetPlayer();sim.nextRaid=300+random()*300;sim.message='';}
 function needsRepair(b){return !!b&&!b.protected&&!b.ruined&&(b.hp<b.maxHp||b.resident?.dead);}
 function restore(b){b.ruined=false;b.hp=b.maxHp;b.fire=0;b.underAttack=0;b.lastHit=null;if(b.resident){const a=b.resident;assign(a,roles[b.model]);a.dead=false;a.hidden=false;a.x=b.x+b.width/2;a.y=b.y+1.3;a.path=[];}options.onRestore?.(b);effect('dust',base(b));}
 // Repairs happen in place: the player must stand within one tile of the building's base.
 const repairReach=1;
 function contactPoint(actor,b){
  const box=options.footprint?.(b)||{left:b.x,right:b.x+b.width,top:b.y,bottom:b.y+.85};
  return {x:Math.max(box.left,Math.min(box.right,actor.x)),y:Math.max(box.top,Math.min(box.bottom,actor.y))};
 }
 function canRepair(b){return needsRepair(b)&&distance(sim.player,contactPoint(sim.player,b))<=repairReach;}
 function repairWith(actor,b,dt){
  const contact=contactPoint(actor,b);
  if(distance(actor,contact)>repairReach){actor.working=false;return true;}
  actor.workTime=(actor.workTime||0)+dt;
  actor.working=true;actor.facing=Math.sign(contact.x-actor.x)||actor.facing;b.repairTime=(b.repairTime||0)+dt;
  if(Math.floor(b.repairTime*3)!==Math.floor((b.repairTime-dt)*3))effect('dust',contact);
  if(b.repairTime>=6){restore(b);b.repairTime=0;actor.working=false;actor.moving=false;actor.path=[];return true;}return false;
 }
 function interact(b){
  if(sim.phase==='retreat')return 'unavailable';
  if(b?.ruined)return 'unavailable';
  if(!b)return 'far';
  if(!['battle','arrival'].includes(sim.phase))return !needsRepair(b)?'intact':canRepair(b)?'repair':'far';
  if(distance(sim.player,{x:b.x+b.width/2,y:b.y+1})>3)return 'far';
  if(['battle','arrival'].includes(sim.phase)){
   if(b.protected||b.ruined||!roles[b.model])return 'unavailable';
   if(sim.player.hp<=0)return 'unavailable';
   if(sim.player.role!==roles[b.model]){const ratio=sim.player.hp/sim.player.maxHp;effect('dust',sim.player);assign(sim.player,roles[b.model]);sim.player.hp=Math.max(1,Math.round(sim.player.maxHp*ratio));}
   sim.message='Classe: '+roles[b.model];return 'changed';
  }
  return needsRepair(b)?'repair':'intact';
 }
 function orderRepair(b){if(['battle','arrival','retreat'].includes(sim.phase)||!canRepair(b))return false;if(sim.repair!==b){b.repairTime=0;sim.player.path=[];sim.player.repath=0;sim.player.workTime=0;}sim.repair=b;return true;}
 function tick(dt,input={x:0,y:0}){
  sim.clock+=dt;
  for(const b of sim.buildings){
   if(b.fire&&!b.ruined&&sim.clock-(b.lastHit??-99)<1.8)b.underAttack=(b.underAttack||0)+dt;
   if(!b.ruined&&b.hp<=0&&(b.underAttack||0)>=8)destroy(b);
  }
  sim.effects=sim.effects.filter(e=>(e.time+=dt)<e.duration);
  for(const actor of [sim.player,...sim.allies,...sim.enemies]){actor.hurt=Math.max(0,(actor.hurt||0)-dt);actor.cooldown=Math.max(0,(actor.cooldown||0)-dt);actor.attack=Math.max(0,(actor.attack||0)-dt);actor.moving=false;actor.working=false;}
  const p=sim.player;
  if(p.hp>0){if(input.x||input.y){sim.repair=null;const x=p.x+input.x*3.8*dt,y=p.y+input.y*3.8*dt;if(walkable(x,y)){p.x=x;p.y=y;p.moving=true;p.facing=Math.sign(input.x)||p.facing;}}}
  if(sim.phase==='arrival'){
   for(const boat of sim.boats){
    const dx=boat.dock.x-boat.x,dy=boat.dock.y-boat.y,d=Math.hypot(dx,dy),step=Math.min(d,2.2*dt);
    if(d>.001){const next={x:boat.x+dx/d*step,y:boat.y+dy/d*step};if(options.boatClear&&!options.boatClear(next.x,next.y))continue;boat.x=next.x;boat.y=next.y;}
    if(d>step+.001)continue;
    boat.x=boat.dock.x;boat.y=boat.dock.y;boat.docked=true;
    boat.dockTime+=dt;
    if(boat.unloaded<boat.passengers&&boat.dockTime>=.15+boat.unloaded*.7){
     const land=landingCell(boat.dock);
     if(!land)continue;
     const i=boat.unloaded++,yellow=boat.roles[i]==='yellow',config=enemyTypes[yellow?'yellowGnome':'gnome'];
     const hp=Math.round(config.hp*.8*(1+.08*(sim.level-1)));
     effect('dust',{x:boat.x+(i-1)*.45,y:boat.y-.15});effect('dust',land);
     sim.enemies.push({...land,boat,hidden:true,landing:{time:0},role:yellow?'yellow':'gnome',hp,maxHp:hp,damage:Math.round(config.damage*.65*(1+.05*(sim.level-1))),range:yellow?4:1,speed:config.speed,cooldown:0,attack:0,facing:1,dead:false});
    }
    boat.arrived=boat.unloaded===boat.passengers;
   }
   for(const enemy of sim.enemies.filter(e=>e.landing)){
    const l=enemy.landing;l.time+=dt;
    // Dust covers the transfer: no visible walking or jumping across the water.
    enemy.hidden=l.time<.28;enemy.moving=false;
    if(l.time>=.65){enemy.landing=null;enemy.hidden=false;}
   }
   if(sim.boats.every(b=>b.arrived)&&sim.enemies.every(e=>!e.landing)){sim.phase='battle';sim.message='';}
  }
  if(['arrival','battle'].includes(sim.phase)){
   for(const enemy of sim.enemies.filter(e=>e.hp>0&&!e.landing)){
    if(enemy.attack>0)continue;
    const fighters=[p,...sim.allies].filter(a=>a.hp>0&&!a.hidden&&a.role!=='pawn'&&distance(a,enemy)<6).sort((a,b)=>distance(a,enemy)-distance(b,enemy));
    const buildings=sim.buildings.filter(b=>!b.protected&&!b.ruined);
    // Keep individual random objectives; favor sites with fewer assigned raiders.
    if(!buildings.includes(enemy.raidTarget)){
     const loads=buildings.map(b=>({b,count:sim.enemies.filter(e=>e!==enemy&&e.hp>0&&e.raidTarget===b).length}));
     const least=Math.min(...loads.map(item=>item.count)),choices=loads.filter(item=>item.count===least);
     enemy.raidTarget=choices.length?choices[Math.floor(random()*choices.length)].b:null;
     enemy.path=[];enemy.repath=0;
    }
    const target=fighters[0]||enemy.raidTarget;
    if(!target){
     if(!enemy.roam||distance(enemy,enemy.roam)<.8||sim.clock>enemy.roamUntil){
      const points=[];for(let y=3.5;y<20.5;y++)for(let x=4.5;x<28.5;x++)if(walkable(x,y))points.push({x,y});
      enemy.roam=points[Math.floor(random()*points.length)];enemy.roamUntil=sim.clock+8+random()*8;enemy.path=[];
     }
     if(enemy.roam)move(enemy,enemy.roam,enemy.speed,dt);
     continue;
    }
    const point=target.model?(options.goal?.(target)||{x:target.x+target.width/2,y:target.y+1.1}):target;
    if(distance(enemy,point)<=enemy.range+.1)attack(enemy,target,{damage:enemy.damage,range:enemy.range,interval:enemy.role==='yellow'?(enemyTypes.yellowGnome.windup+enemyTypes.yellowGnome.impact+enemyTypes.yellowGnome.rest):1});else move(enemy,point,enemy.speed,dt);
   }
   for(const a of sim.allies.filter(a=>a.hp>0)){
    if(a.role==='pawn'){
     if(a.hidden)continue;
     const door={x:a.home.x+a.home.width/2,y:a.home.y+1.2};
     if(distance(a,door)<.8){a.x=door.x;a.y=door.y;effect('dust',door);a.hidden=true;a.moving=false;a.path=[];}else move(a,door,2.8,dt);
     continue;
    }
    if(a.attack>0)continue;
    const target=sim.enemies.filter(e=>e.hp>0&&!e.landing).sort((x,y)=>distance(x,a)-distance(y,a))[0];if(!target)continue;
    const config=stats(a.role);if(distance(a,target)<=config.range)attack(a,target,config);else move(a,target,2.6,dt);
   }
   if(sim.phase==='battle'&&sim.enemies.every(e=>e.hp<=0))end(true);
   else if(sim.phase==='battle'&&sim.buildings.filter(b=>!b.protected).every(b=>b.ruined))retreat();
  }else if(sim.phase==='retreat'){
   retreatTick(dt);
  }else{
   if(sim.level>=3){sim.nextRaid-=dt;if(sim.nextRaid<=0)start();}
   if(sim.repair&&(p.hp<=0||repairWith(p,sim.repair,dt)))sim.repair=null;

  }
  for(const actor of [sim.player,...sim.allies,...sim.enemies]){
   const animation=actor.attack>0?'attack':actor.moving?'run':'idle';
   actor.animTime=animation===actor.animation?(actor.animTime||0)+dt:0;actor.animation=animation;
  }
  sim.shots=sim.shots.filter(s=>{
   if((s.source===sim.player||s.target===sim.player)&&sim.clock<(sim.player.respawnUntil||0))return false;
   s.time+=dt;if(s.time<(s.delay||0))return true;
   if(s.kind==='acorn'&&!s.launched){
    if(s.source.hp<=0||s.target.hp<=0&&!s.target.model)return false;
    const aim=s.target.model?base(s.target):{x:s.target.x,y:s.target.y};
    if(distance(s.source,aim)>enemyTypes.yellowGnome.reach)return false;
    s.fromX=s.source.x+s.source.facing*.4;s.fromY=s.source.y;s.aim=aim;
    s.duration=Math.max(.12,Math.hypot(aim.x-s.fromX,aim.y-s.fromY)/8);s.launched=true;
   }
   const t=Math.min(1,(s.time-(s.delay||0))/s.duration),aim=s.aim||s.target;
   s.x=s.fromX+(aim.x-s.fromX)*t;s.y=s.fromY+(aim.y-s.fromY)*t;
   if(t>=1){
    if(s.kind==='magic')effect('monkEffect',s.target);
    const current=s.target.model?base(s.target):s.target;
    if(!s.target.visualOnly&&(s.kind!=='acorn'||distance(current,aim)<=enemyTypes.yellowGnome.radius))damage(s.target,s.damage);
    return false;
   }return true;
  });
 }
 function playerAttack(target){
  const player=sim.player;
  if(!['arrival','battle'].includes(sim.phase)||player.hp<=0||player.role==='pawn')return;
  const config=stats(player.role);
  const valid=enemy=>enemy&&sim.enemies.includes(enemy)&&enemy.hp>0&&!enemy.landing&&distance(enemy,player)<=config.range;
  if(['archer','monk'].includes(player.role)&&!valid(target))return;
  if(!valid(target))target=sim.enemies.filter(valid).sort((a,b)=>distance(a,player)-distance(b,player))[0];
  attack(player,target,config);
 }

 return Object.assign(sim,{tick,start,end,interact,orderRepair,playerAttack,destroy,needsRepair,canRepair,walkable});
}
