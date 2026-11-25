(async()=>{
 const $=id=>document.getElementById(id),canvas=$('raid-world'),ctx=canvas.getContext('2d'),keys=new Set();let sim,images,last=0,view={scale:1,x:0,y:0},touch={x:0,y:0},repairTarget=null;
 const names={pawn:'Camponês',knight:'Cavaleiro',archer:'Arqueiro',lancer:'Lanceiro',monk:'Monge'};
 function reset(){sim=createRaidPreview(Number($('level').value));keys.clear();touch={x:0,y:0};$('repair').close();}
 try{
 images=await loadImages();
 const extra={fire:'assets/tiny-swords/Particle FX/Fire_01.png',explosion:'assets/tiny-swords/Particle FX/Explosion_01.png',boat:'assets/references/3bn0bs/separated/boat-empty.png'};
 for(const color of ['Blue','Red','Purple','Yellow'])for(const [role,path] of Object.entries({pawn:'Pawn/Pawn_Interact Hammer',knight:'Warrior/Warrior_Attack1',archer:'Archer/Archer_Shoot',lancer:'Lancer/Lancer_Right_Attack',monk:'Monk/Heal'}))extra[color+role+'Attack']='assets/tiny-swords/Units/'+color+' Units/'+path+'.png';
 await Promise.all(Object.entries(extra).map(([key,src])=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>{images[key]=img;resolve();};img.onerror=()=>reject(Error('Não foi possível carregar '+src));img.src=src;})));
 reset();
 function screenPoint(event){const r=canvas.getBoundingClientRect();return {x:((event.clientX-r.left)-view.x)/(32*view.scale),y:((event.clientY-r.top)-view.y)/(32*view.scale)};}
 function sprite(image,x,y,frame=0,scale=.5,facing=1,frameW){if(!image)return;const h=image.height,w=frameW||h;ctx.save();ctx.translate(x*32,y*32);ctx.scale(facing,1);ctx.drawImage(image,(frame%Math.floor(image.width/w))*w,0,w,h,-w*scale/2,-h*scale/2-13.5,w*scale,h*scale);ctx.restore();}
 function drawYellow(image,x,y,frame,scale,facing=1){
  const size=image.height,count=Math.floor(image.width/size);frame=((frame%count)+count)%count;
  ctx.save();ctx.translate(x*32,y*32);ctx.scale(facing,1);
  // Fixed feet anchor; exclude the projectile already baked into the source sheet.
  ctx.drawImage(image,frame*size,0,120,size,-58*scale,-123*scale,120*scale,size*scale);ctx.restore();
 }
 function actor(a){if(a.hp<=0||a.hidden)return;let image,frame=Math.floor(sim.clock*(a.moving?12:8));
  if(a.role==='gnome'||a.role==='yellow'){image=images[(a.role==='yellow'?'yellow':'gnome')+(a.attack>0?'Strike':a.moving?'Run':'Idle')];if(a.attack>0)frame=Math.min(a.role==='yellow'?11:6,Math.floor((1-a.attack/(a.attackDuration||.38))*(a.role==='yellow'?12:7)));}
  else if(a.working){image=a===sim.player?images.pawnBuild:images[a.color+'pawnAttack'];}
  else if(a.attack>0){image=a===sim.player?images[a.role+'Attack']:images[a.color+a.role+'Attack'];frame=Math.min(image.width/image.height-1,Math.floor((1-a.attack/(a.attackDuration||.38))*(image.width/image.height)));}
  else image=a===sim.player?images[a.role+(a.moving?'Run':'Idle')]:images['npc'+a.color+a.role+(a.moving?'Run':'Idle')];
  if(a.role==='yellow')drawYellow(image,a.x,a.y-(a.hop||0)/32,raidYellowFrame(a,Math.floor(image.width/image.height)),.5,a.facing);
  else sprite(image,a.x,a.y-(a.hop||0)/32,frame,.5,a.facing);
  if(a.hp<a.maxHp||a.role==='gnome'||a.role==='yellow'){const max=a.maxHp||a.initialHp||a.hp;a.initialHp??=a.hp;ctx.fillStyle='#342c30';ctx.fillRect(a.x*32-12,a.y*32-43,24,4);ctx.fillStyle=a.role==='gnome'||a.role==='yellow'?'#e75e56':'#85bb66';ctx.fillRect(a.x*32-11,a.y*32-42,22*Math.min(1,a.hp/max),2);}
 }
 function draw(){
  const w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);}
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=false;ctx.fillStyle='#47a6a5';ctx.fillRect(0,0,w,h);
  const mobile=w<700;view.scale=mobile?Math.max(.8,Math.min(w/650,h/650)):Math.min(w/1180,(h-50)/900);view.x=mobile?w/2-sim.player.x*32*view.scale:(w-1120*view.scale)/2+64*view.scale;view.y=mobile?h*.45-sim.player.y*32*view.scale:(h-864*view.scale)/2+64*view.scale;
  ctx.translate(view.x,view.y);ctx.scale(view.scale,view.scale);
  for(let y=3;y<=20;y++)for(let x=4;x<=28;x++){ctx.drawImage(images.terrain,64,64,64,64,x*32,y*32,32,32);}
  ctx.strokeStyle='#b5e8d0';ctx.lineWidth=5;ctx.strokeRect(128,96,800,576);
  for(const boat of sim.boats){const frame=Math.floor(sim.clock*10)%24;ctx.drawImage(images.boat,frame*158,0,158,128,boat.x*32-40,boat.y*32-35,79,64);if(!boat.arrived)for(let i=boat.unloaded;i<boat.passengers;i++){
   const x=boat.x+(i-1)*.45,y=boat.y-.15;
   if(boat.roles[i]==='yellow')drawYellow(images.yellowIdle,x,y,raidYellowFrame({},images.yellowIdle.width/images.yellowIdle.height,sim.clock),.33);
   else sprite(images.gnomeIdle,x,y,frame,.33,1);
  }}
  const drawables=[...sim.buildings.map(b=>({y:b.y+.7,draw:()=>{
   const model=getBuildingModel(b.model),img=b.model==='Tower'?images.tower:b.color==='Black'?images.houseBlack:images['building'+b.model+b.color];
   if(!b.ruined||sim.clock<b.collapseUntil)ctx.drawImage(img,b.x*32,(b.y+1)*32-model.height/2,model.width/2,model.height/2);
   else{ctx.fillStyle='#594938';ctx.fillRect(b.x*32,b.y*32,b.width*32,23);for(let i=0;i<b.width;i++)ctx.drawImage(images.rock,b.x*32+i*28,b.y*32-12,48,48);ctx.fillStyle='#fff1c8';ctx.font='11px Georgia';ctx.textAlign='center';ctx.fillText('Reconstruir', (b.x+b.width/2)*32,b.y*32+33);}
   if(b.fire>0&&!b.ruined)for(let i=0;i<b.width;i++){sprite(images.fire,b.x+i+.5,b.y+.3,Math.floor(sim.clock*10+i*2),.7);sprite(images.fire,b.x+i+.5,b.y-1.1,Math.floor(sim.clock*10+i*2+3),.65);}
   if(!b.protected){ctx.fillStyle='#402d28';ctx.fillRect(b.x*32,b.y*32+25,b.width*32,4);ctx.fillStyle='#89b76e';ctx.fillRect(b.x*32,b.y*32+25,b.width*32*b.hp/b.maxHp,4);}
  }})),...[sim.player,...sim.allies,...sim.enemies].map(a=>({y:a.y,draw:()=>actor(a)}))];
  drawables.sort((a,b)=>a.y-b.y).forEach(item=>item.draw());
  for(const s of sim.shots){
   if(s.time<(s.delay||0)||s.kind==='magic')continue;
   const t=Math.min(1,(s.time-(s.delay||0))/s.duration),px=s.x*32,py=s.y*32-20-Math.sin(t*Math.PI)*18;
   if(s.kind==='arrow'){ctx.save();ctx.translate(px,py);ctx.rotate(Math.atan2(s.target.y-s.fromY,s.target.x-s.fromX));ctx.drawImage(images.arrow,-16,-16,32,32);ctx.restore();}
   else{ctx.fillStyle='#615b43';ctx.strokeStyle='#26343d';ctx.lineWidth=1;ctx.beginPath();ctx.arc(px,s.y*32-6,3,0,Math.PI*2);ctx.fill();ctx.stroke();}
  }
  for(const e of sim.effects){
   const image=images[e.kind],size=image.height,frame=Math.min(image.width/size-1,Math.floor(e.time/e.duration*(image.width/size)));
   if(e.kind==='monkEffect'){
    const target=e.target||e,x=target.x*32,y=target.y*32;
    // One compact effect follows only the enemy that received this spell.
    ctx.drawImage(image,frame*size,0,size,size,x-18,y-30,36,36);
   }else sprite(image,e.x,e.y,frame,e.kind==='explosion'?.65:1);
  }
 }
 $('start').onclick=()=>sim.start();$('finish').onclick=()=>{if(['arrival','battle'].includes(sim.phase))sim.end();};$('reset').onclick=reset;$('level').onchange=reset;
 $('ruins').onclick=()=>{sim.end();sim.destroy(sim.buildings.find(b=>b.model==='House3'));sim.message='Armazém destruído, estoque zerado. Camponeses sobreviventes vão reconstruir; você também pode clicar nas ruínas.';};
 $('confirm').onclick=()=>{sim.orderRepair(repairTarget);$('repair').close();};$('cancel').onclick=()=>$('repair').close();
 window.addEventListener('keydown',e=>{if(e.target.matches('select,button')||$('repair').open)return;if(['KeyW','KeyA','KeyS','KeyD','KeyJ'].includes(e.code)){e.preventDefault();keys.add(e.code);}if(e.code==='KeyJ')sim.playerAttack();});window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();touch={x:0,y:0};});
 canvas.onclick=e=>{const p=screenPoint(e),b=[...sim.buildings].sort((a,b)=>b.y-a.y).find(b=>p.x>=b.x&&p.x<=b.x+b.width&&p.y>=b.y-(getBuildingModel(b.model).height/64-1)&&p.y<=b.y+1);
  if(b){const action=sim.interact(b);if(action==='repair'){repairTarget=b;keys.clear();touch={x:0,y:0};$('repair').showModal();}if(action==='far')sim.message='Aproxime-se da construção para interagir.';if(action==='unavailable')sim.message='Esta construção não permite troca de classe.';return;}
  sim.playerAttack(sim.enemies.filter(a=>a.hp>0&&Math.hypot(a.x-p.x,a.y-p.y)<1.5).sort((a,b)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]);
 };
 const stick=$('stick');let pointer=null;function steer(e){const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2;touch=Math.hypot(dx,dy)<8?{x:0,y:0}:Math.abs(dx)>Math.abs(dy)?{x:Math.sign(dx),y:0}:{x:0,y:Math.sign(dy)};stick.querySelector('i').style.transform=`translate(${touch.x*20}px,${touch.y*20}px)`;}
 stick.onpointerdown=e=>{pointer=e.pointerId;stick.setPointerCapture(pointer);steer(e);};stick.onpointermove=e=>{if(e.pointerId===pointer)steer(e);};for(const type of ['pointerup','pointercancel','lostpointercapture'])stick.addEventListener(type,()=>{pointer=null;touch={x:0,y:0};stick.querySelector('i').style.transform='';});$('attack').onclick=()=>sim.playerAttack();
 document.addEventListener('visibilitychange',()=>{last=0;keys.clear();touch={x:0,y:0};});
 function frame(time){const dt=last?Math.min(.05,(time-last)/1000):0;last=time;
  if(!document.hidden&&!$('repair').open){const x=touch.x||(keys.has('KeyD')?1:keys.has('KeyA')?-1:0),y=x?0:touch.y||(keys.has('KeyS')?1:keys.has('KeyW')?-1:0);sim.tick(dt,{x,y});if(keys.has('KeyJ'))sim.playerAttack();}
  draw();const active=['arrival','battle'].includes(sim.phase);$('alert').hidden=!active;$('hero').textContent=names[sim.player.role];$('health').textContent='Vida '+sim.player.hp+'/'+sim.player.maxHp;$('count').textContent='Inimigos: '+sim.enemies.filter(e=>e.hp>0).length+' · Aliados: '+sim.allies.filter(a=>a.hp>0).length;
  const stock=sim.buildings.find(b=>b.stock).stock;$('stock').textContent='Armazém: '+Object.values(stock).join(' / ');
  $('status').textContent=sim.message;$('timer').textContent='Próximo: '+Math.ceil(sim.nextRaid/60)+' min';$('start').disabled=active||sim.level<3;$('finish').disabled=!active;requestAnimationFrame(frame);
 }requestAnimationFrame(frame);
 }catch(error){$('status').textContent='Erro: '+error.message;console.error(error);}
})();
