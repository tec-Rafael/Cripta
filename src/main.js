const canvas = document.querySelector('#world');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobileConstruction = matchMedia('(hover:none) and (pointer:coarse), (max-width:600px)');
const SIZE = MapGenerator.size;
let drawScene;
let map;
const pawn = createPawn(createControls(canvas));
let iteration = 0;
let previousFrame = 0;
const el=id=>document.getElementById(id);
let wallet=0, noticeTimer;
try {wallet=Math.max(0,parseInt(localStorage.getItem('cripta.coins'),10)||0);}catch{}
// One-time local construction test credit; never applied on the published site.
try {
  const creditKey='cripta.local.coin-refill.2026-11-15.v2';
  if (['file:','http:'].includes(location.protocol) &&
      (location.protocol==='file:' || ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname)) &&
      !localStorage.getItem(creditKey)) {
    wallet+=100;
    localStorage.setItem('cripta.coins',String(wallet));
    localStorage.setItem(creditKey,'100');
  }
} catch {}
// Additional one-time local supplies for placement and construction tests.
try {
  const creditKey='cripta.local.construction-supplies.2026-11-17.catalog-v3';
  if ((location.protocol==='file:' || location.protocol==='http:'&&
      ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname)) && !localStorage.getItem(creditKey)) {
    const key='cripta.home.inventory.v1';
    const saved=JSON.parse(localStorage.getItem(key))||{};
    for(const kind of ['wood','gold'])saved[kind]=(Number.isSafeInteger(saved[kind])&&saved[kind]>=0?saved[kind]:0)+500;
    saved.order=[...new Set([...(Array.isArray(saved.order)?saved.order:[]),'wood','gold'])];
    localStorage.setItem(key,JSON.stringify(saved));
    wallet+=500;localStorage.setItem('cripta.coins',String(wallet));
    localStorage.setItem(creditKey,'500');
  }
} catch {}
// One-time local coin refill requested for construction testing.
try {
  const creditKey='cripta.local.gold-coins.2026-11-17.v1';
  if ((location.protocol==='file:' || location.protocol==='http:'&&
      ['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname)) && !localStorage.getItem(creditKey)) {
    wallet+=100;localStorage.setItem('cripta.coins',String(wallet));
    localStorage.setItem(creditKey,'100');
  }
} catch {}
// One-time local coin grant for the resident and building tests.
try {
  const creditKey='cripta.local.coins.2026-11-24.npc-test-v1';
  const localGame=location.protocol==='file:' ||
    ['http:','https:'].includes(location.protocol)&&['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  if(localGame&&!localStorage.getItem(creditKey)){
    wallet+=1000;
    localStorage.setItem('cripta.coins',String(wallet));
    localStorage.setItem(creditKey,'1000');
  }
} catch {}
const progression = createProgression();
let forceBossTest=false;
// One-time local XP grant requested for the level-five boss test.
try {
  const testKey='cripta.local.boss-test.level5.2026-11-23.v2';
  const localGame=location.protocol==='file:' ||
    ['http:','https:'].includes(location.protocol)&&['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  if(localGame&&!localStorage.getItem(testKey)){
    progression.die();
    progression.add(Math.max(0,700-progression.state.totalXP));
    forceBossTest=true;
    localStorage.setItem(testKey,'done');
  }
} catch {}
// One-time local grant to test the hyenas: the bear checkpoint (which opens the desert) and level 7.
try {
  const testKey='cripta.local.hyena-test.2026-12-07.v1';
  const localGame=location.protocol==='file:' ||
    ['http:','https:'].includes(location.protocol)&&['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  if(localGame&&!localStorage.getItem(testKey)){
    if(progression.checkpoint<5)progression.defeatBoss(5);
    progression.add(Math.max(0,1400-progression.state.totalXP));
    localStorage.setItem(testKey,'done');
  }
} catch {}
// One-time local burning house for the raid repair test.
try {
  const testKey='cripta.local.raid-repair-test.2026-11-29.v1';
  const localGame=location.protocol==='file:' ||
    ['http:','https:'].includes(location.protocol)&&['localhost','127.0.0.1','::1','[::1]'].includes(location.hostname);
  if(localGame&&!localStorage.getItem(testKey)){
    const key='cripta.home.buildings.v1';
    const saved=JSON.parse(localStorage.getItem(key));
    const buildings=Array.isArray(saved)?saved:[];
    // Damage an existing player building; otherwise add a red house beside the main house.
    let house=buildings.find(b=>['Blue','Red','Purple','Yellow'].includes(b?.color));
    if(!house){house={model:'House1',color:'Red',x:31,y:31};buildings.push(house);}
    Object.assign(house,{raidHp:20,raidFire:true});
    localStorage.setItem(key,JSON.stringify(buildings));
    localStorage.setItem(testKey,'done');
  }
} catch {}
const homeInventory = createHomeInventory(canvas, pawn);
function collectCoin(amount=1){
  wallet+=Number.isSafeInteger(amount)&&amount>0?amount:1;el('wallet').textContent=wallet;
  try{localStorage.setItem('cripta.coins',String(wallet));}catch{}
}
function notifyBattle(text){
  clearTimeout(noticeTimer);el('battle-notice').textContent=text;el('battle-notice').hidden=false;
  noticeTimer=setTimeout(()=>{el('battle-notice').hidden=true;},3500);
}
el('home-level-toggle').addEventListener('click',()=>{
  if(map?.encounter)return;
  const button=el('home-level-toggle');
  const expanded=button.getAttribute('aria-expanded')!=='true';
  button.setAttribute('aria-expanded',String(expanded));
  button.setAttribute('aria-label',expanded?'Mostrar experiência':'Mostrar nível atual');
  el('vitals').setAttribute('data-show-level',String(expanded));
});
function syncBattle(){
  const r=map.raid?.active?map.raid.sim:null;
  const e=map.encounter||(r?{id:r.player.role,hp:r.player.hp,stats:{hp:r.player.maxHp},enemies:r.enemies.map(e=>({...e,kind:e.role==='yellow'?'yellowGnome':e.role}))}:null);
  el('life').hidden=!e;
  el('vitals').setAttribute('data-world',e?'adventure':'home');
  const progress=progression.state;
  el('home-level-label').textContent='Nível '+progress.level;
  if(e){
    el('vitals').setAttribute('data-show-level','false');
    el('home-level-toggle').setAttribute('aria-expanded','false');
    el('home-level-toggle').setAttribute('aria-label','Mostrar nível atual');
  }
  el('player-level').textContent=progress.level;
  el('player-level').setAttribute('aria-label','Nível '+progress.level);
  const xp=el('experience');
  xp.setAttribute('aria-valuemax',progress.required);xp.setAttribute('aria-valuenow',progress.xp);
  xp.setAttribute('aria-valuetext',progress.xp+' de '+progress.required+' XP. Nível '+progress.level);
  xp.style.setProperty('--xp',progress.xp/progress.required*100+'%');
  xp.querySelector('span').textContent=progress.xp+' / '+progress.required+' XP';
  el('remaining').hidden=!e;el('battle-buttons').hidden=e?.id!=='knight';
  el('guard').hidden=e?.id!=='knight';el('wallet').textContent=wallet;
  if(e){
    const bar=el('life').querySelector('[role="progressbar"]');
    bar.setAttribute('aria-valuemax',e.stats.hp);bar.setAttribute('aria-valuenow',e.hp);
    bar.style.setProperty('--health',e.hp/e.stats.hp*100+'%');
    el('life').querySelector('b').textContent=e.hp+' / '+e.stats.hp;
    for(const kind of ['gnome','yellowGnome','bear','snake','hyena','minotaur']){
      const count=e.enemies.filter(enemy=>enemy.kind===kind&&enemy.hp>0).length;
      const row=el('remaining-'+kind);row.hidden=count===0;row.querySelector('b').textContent=count;
    }
  }
}
function canFight(){return map?.encounter&&!document.querySelector('dialog[open]');}
let selectedEnemy=null;
function attackSelected(){
  if(!canFight())return;
  map.encounter.attack(selectedEnemy);
}
let attackPointer=null;
let hoverPointer=null;
enablePinchZoom(canvas,()=>{
  pawn.pause();homeInventory.stop();attackPointer=null;hoverPointer=null;
});
canvas.addEventListener('pointerleave',()=>{hoverPointer=null;canvas.classList.remove('building-clickable','building-unavailable');});
canvas.isPositioningBuilding=()=>Boolean(attackPointer?.placingTouch);
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||attackPointer)return;
  const placingTouch=event.pointerType==='touch'&&homeConstruction.job?.phase==='placing';
  if(placingTouch){pawn.pause();canvas.touchPlacement=true;canvas.setPointerCapture(event.pointerId);}
  homeConstruction.aim(placingTouch?canvas.placementPointer():event,canvas);
  attackPointer={id:event.pointerId,x:event.clientX,y:event.clientY,moved:false,placingTouch,lastX:event.clientX,lastY:event.clientY,
    site:homeConstruction.job?.phase==='placing'?{...homeConstruction.preview}:null};
});
canvas.addEventListener('pointermove',event=>{
  if(!attackPointer||attackPointer.id===event.pointerId){
    if(attackPointer?.placingTouch){
      canvas.panPlacement(event.clientX-attackPointer.lastX,event.clientY-attackPointer.lastY);
      attackPointer.lastX=event.clientX;attackPointer.lastY=event.clientY;
    }
    homeConstruction.aim(attackPointer?.placingTouch?canvas.placementPointer():event,canvas);
    if(attackPointer?.placingTouch)attackPointer.site={...homeConstruction.preview};
  }
  if(event.pointerType==='mouse')hoverPointer={clientX:event.clientX,clientY:event.clientY};
  if(attackPointer?.id===event.pointerId&&Math.hypot(event.clientX-attackPointer.x,event.clientY-attackPointer.y)>8)
    attackPointer.moved=true;
});
for(const type of ['pointercancel','lostpointercapture'])canvas.addEventListener(type,event=>{
  if(attackPointer?.id===event.pointerId)attackPointer=null;
});
canvas.addEventListener('pointerup',event=>{
  const tap=attackPointer;
  if(!tap||tap.id!==event.pointerId)return;
  if(tap.placingTouch){
    canvas.panPlacement(event.clientX-tap.lastX,event.clientY-tap.lastY);
    homeConstruction.aim(canvas.placementPointer(),canvas);
    tap.site={...homeConstruction.preview};
  }
  attackPointer=null;
  if(tap.moved&&!tap.placingTouch)return;
  if(homeConstruction.job){
    if(homeConstruction.job.phase==='placing'&&!tap.placingTouch){
      homeConstruction.aim(event,canvas);
      if(event.pointerType==='mouse'&&!mobileConstruction.matches)
        homeConstruction.select(event,canvas,homeConstruction.preview);
    }
    return;
  }
  if(map.raid?.interact(canvas,event))return;
  if(adventure.interact(map,canvas,event))return;
  if(!canFight()||!canvas.worldToScreen)return;
  const rect=canvas.getBoundingClientRect();
  const x=(event.clientX-rect.left)*canvas.width/rect.width;
  const y=(event.clientY-rect.top)*canvas.height/rect.height;
  const hit=[...map.encounter.enemies,...map.encounter.mineTargets.filter(t=>t.mine.state==='active')].map(enemy=>{
    const p=canvas.worldToScreen(enemy);
    return {enemy,distance:Math.hypot(x-p.x,y-p.y+25)};
  }).filter(h=>h.distance<(h.enemy.mine?90:h.enemy.kind==='minotaur'?70:42)).sort((a,b)=>a.distance-b.distance)[0];
  if(hit){
    selectedEnemy=hit.enemy;
    map.encounter.selected=selectedEnemy;
    attackSelected();
  }else if(!['archer','monk'].includes(map.encounter.id))attackSelected();
});
el('guard').onpointerdown=e=>{if(map?.raid?.active){el('guard').setPointerCapture(e.pointerId);map.raid.guard(true);return;}if(canFight()&&map.encounter.id==='knight'){el('guard').setPointerCapture(e.pointerId);map.encounter.setGuard(true);}};
function releaseGuard(){map?.raid?.guard(false);map?.encounter?.setGuard(false);}
el('guard').onlostpointercapture=releaseGuard;
el('guard').onpointerup=releaseGuard;
el('guard').onpointercancel=releaseGuard;
window.addEventListener('blur',releaseGuard);
window.addEventListener('keydown',e=>{
  if(map?.raid?.active&&!document.querySelector('dialog[open]')){if(e.code==='KeyJ')map.raid.attack();if(e.code==='Space'){e.preventDefault();map.raid.guard(true);}return;}
  if(!canFight()||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.code==='KeyJ')attackSelected();
  if(e.code==='Space'&&map.encounter.id==='knight'){e.preventDefault();map.encounter.setGuard(true);}
});
window.addEventListener('keyup',e=>{if(e.code==='Space')releaseGuard();});
el('controls-toggle').onclick=()=>{
  const help=el('controls-help');
  help.hidden=!help.hidden;
  el('controls-toggle').setAttribute('aria-expanded',String(!help.hidden));
};
el('settings').onclick=()=>{homeInventory.stop();pawn.pause();releaseGuard();el('preferences').showModal();};
function changeWorld(next) {
  selectedEnemy=null;
  attackPointer=null;
  map = next;
  map.dry = map.land.map((row,y) => row.map((cell,x) => cell && !map.pools[y][x]));
  pawn.spawn(map);
  const bossLevel=progression.nextBoss;
  map.encounter=map.name==='Aventura'?createEncounter(map,pawn,pawn.character,collectCoin,{level:progression.state.level,bossLevel:bossLevel??5,boss:map.desert?(bossLevel!==null&&progression.state.level>=bossLevel):forceBossTest||(bossLevel!==null&&progression.state.level>=bossLevel),onDefeat:enemy=>{if(enemy.bossLevel){progression.defeatBoss(enemy.bossLevel);}progression.add(enemy.xp);map.encounter?.levelUp(progression.state.level);}}):null;
  if(map.encounter&&!map.desert)forceBossTest=false;
  homeConstruction.attach(map);
  homeInventory.attach(map);
  if(map.name==='Lar'&&!map.raid)map.raid=createHomeRaid(map,pawn,{level:()=>progression.state.level,construction:homeConstruction,warehouse,inventory:homeInventory,notify:notifyBattle});
  el('battle-notice').hidden=true;syncBattle();
  iteration++;
  document.querySelector('#announcement').textContent = `${map.name}. Cenário de ${SIZE} por ${SIZE} casas.`;
  canvas.dataset.generation = iteration;
  canvas.animate([{ opacity: .3, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: reducedMotion.matches ? 0 : 450, easing: 'ease-out' });
}

const homeConstruction = createHomeConstruction(homeInventory, pawn, {
  get coins(){return wallet;},
  refund(amount){
    wallet+=amount;el('wallet').textContent=wallet;
    try{localStorage.setItem('cripta.coins',String(wallet));}catch{}
  },
  spend(amount){
    if(wallet<amount)return false;
    wallet-=amount;el('wallet').textContent=wallet;
    try{localStorage.setItem('cripta.coins',String(wallet));}catch{}
    return true;
  }
});
canvas.isPlacingBuilding=()=>Boolean(homeConstruction.job);
el('cancel-construction').onclick=()=>homeConstruction.cancel();
el('flip-construction').onclick=()=>homeConstruction.tilt();
el('confirm-construction').onclick=()=>{
  const site=homeConstruction.preview;
  if(site?.valid)homeConstruction.select(null,canvas,{...site});
};
const warehouse=createWarehouse(homeInventory,pawn,{
  get coins(){return wallet;},
  change(amount){wallet+=amount;el('wallet').textContent=wallet;try{localStorage.setItem('cripta.coins',String(wallet));}catch{}}
});
// The desert opens once the bear, the first boss, has been defeated.
const adventure = createAdventure(pawn, changeWorld, {desertUnlocked:()=>progression.checkpoint>=5});
el('game-over').addEventListener('cancel',event=>event.preventDefault());
function clearCoinsOnDeath(){
  // Restore the last defeated boss checkpoint; keep home resources.
  progression.die();
  homeInventory.clearCarried();
  wallet=0;
  el('wallet').textContent=wallet;
  try{localStorage.setItem('cripta.coins','0');}catch{}
}
el('retry').onclick=()=>{
  clearCoinsOnDeath();
  el('game-over').close();
  adventure.start();
};

function render(time) {
  requestAnimationFrame(render);
  if (!map || time - previousFrame < 1000 / 40) return;
  const dt = Math.min(.05, (time - previousFrame) / 1000);
  if (!document.hidden && !document.querySelector('#raid-repair[open]') && !adventure.paused && !el('preferences').open && !el('game-over').open && !homeConstruction.opened && !warehouse.opened) {
    homeConstruction.update(dt);
    homeInventory.update(dt);
    if(map.encounter?.hp!==0&&!map.raid?.blocksMovement)pawn.update(map, dt);
    moveSheep(map, pawn, dt);
    if(!map.raid?.active)updateHomeNpcs(map, pawn, dt);
    if(map.name==='Lar'){map.raid?.update(dt);syncBattle();}
    if(map.encounter){
      const e=map.encounter, hp=e.hp, count=e.enemies.length;
      e.update(dt);
      if(hp>0 && e.hp===0)clearCoinsOnDeath();
      if(hp!==e.hp||count!==e.enemies.length)syncBattle();
      if(!e.hp && e.deathTime>=.8){
        pawn.pause();
        el('game-over').showModal();
      }
    }
  }
  if(document.querySelector('dialog[open]'))homeInventory.stop();
  el('raid-alert').hidden=!map.raid?.active;
  previousFrame = time;
  el('cancel-construction').hidden=!homeConstruction.job||map.name!=='Lar';
  drawScene(map, pawn, time);
  const placing=homeConstruction.job?.phase==='placing';
  if(placing&&canvas.touchPlacement)homeConstruction.aim(canvas.placementPointer(),canvas);
  el('confirm-construction').hidden=!placing||map.name!=='Lar'||!mobileConstruction.matches;
  el('confirm-construction').disabled=!homeConstruction.preview?.valid;
  el('flip-construction').hidden=!placing||map.name!=='Lar'||!homeConstruction.canTilt;
  el('flip-construction').setAttribute('aria-pressed',String(Boolean(homeConstruction.job?.tilted)));
  const buildingReady=Boolean(hoverPointer&&adventure.clickableBuilding(map,canvas,hoverPointer));
  canvas.classList.toggle('building-clickable',buildingReady);
  canvas.classList.toggle('building-unavailable',Boolean(!buildingReady&&hoverPointer&&adventure.clickableBuilding(map,canvas,hoverPointer,false)));
}

async function start() {
  try {
    const images = await loadImages();
    drawScene = createScene(canvas, images, {get matches(){return reducedMotion.matches||el('quiet-world').checked;}}, await createDesertImages(images));
    document.querySelector('#loading').hidden = true;
    adventure.start();
    requestAnimationFrame(render);
  } catch (error) { document.querySelector('#loading').textContent = error.message; }
}
start();
