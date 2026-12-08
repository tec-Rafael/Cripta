// Test the ground line of each fence piece, including the width of its posts.
function fenceTouchesMountain(map, from, to) {
  const steps=Math.max(1,Math.ceil(Math.hypot(to.x-from.x,to.y-from.y)*16));
  for(let i=0;i<=steps;i++){
    const x=from.x+(to.x-from.x)*i/steps,y=from.y+(to.y-from.y)*i/steps;
    for(const dx of [-.08,.08])for(const dy of [-.08,.08])
      if((map.heights[Math.floor(y+dy)]?.[Math.floor(x+dx)]||0)>0)return true;
  }
  return false;
}

function createScene(canvas, baseImages, reducedMotion, desertImages = null) {
  let images = baseImages;
  // Desert enemies: frame of the swing that hurts, size on screen, ground row of the sheets, shadow and health bar.
  const desertEnemies = {
    snake:{impact:3,scale:1,ground:35,shadow:[35,6],bar:34,barY:-84},
    hyena:{impact:5,scale:1,ground:12,shadow:[26,11],bar:34,barY:-92},
    minotaur:{impact:6,scale:1.15,ground:59,shadow:[44,15],bar:56,barY:-150},
  };
  const SIZE = MapGenerator.size;
  const TILE = 64;
  const buildingOpacity = new WeakMap();
  const MARGIN = 64;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const inside = (mask, x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE && mask[y][x];

  function drawSprite(kind, frame, frameWidth, frameHeight, x, y, width, height) {
    ctx.drawImage(images[kind], frame * frameWidth, 0, frameWidth, frameHeight, x, y, width, height);
  }

  // Beach rings of a desert island: 1 = shoreline tiles (edge art), 2 = the soft band behind them.
  function beachRing(mask, x, y) {
    if (![[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dy]) => inside(mask, x+dx, y+dy))) return 1;
    return [[2,0],[-2,0],[0,2],[0,-2],[1,1],[-1,1],[1,-1],[-1,-1]].some(([dx,dy]) => !inside(mask, x+dx, y+dy)) ? 2 : 0;
  }

  function terrain(mask, image, view, elevated = false, ramps = [], beach = false) {
    for (let y = view.top; y < view.bottom; y++) {
      for (let x = view.left; x < view.right; x++) {
        if (!inside(mask, x, y)) continue;
        const ramp = elevated && ramps.find(s=>s.x===x && s.y===y);
        if (ramp) {
          continue;
        }
        const north = inside(mask, x, y - 1), south = inside(mask, x, y + 1);
        const west = inside(mask, x - 1, y), east = inside(mask, x + 1, y);
        const sx = !west && !east ? 192 : !west ? 0 : !east ? 128 : 64;
        // Left atlas block is shoreline grass; the right block is rocky mountain.
        const sourceX = elevated ? 320 + sx : sx;
        // Row 192 is capped on both sides vertically. Use it only for
        // isolated rows; a connected southern edge uses the open-top row 128.
        const sy = !north && !south ? 192 : !north ? 0 : !south ? 128 : 64;
        const dx = MARGIN + x * TILE, dy = MARGIN + y * TILE;
        if (elevated) {
          // Bottom-row cliff tiles include the rounded stone foot and ground seam.
          const wallX = 320 + sx;
          if (!south) {
            ctx.drawImage(image, wallX, 320, 64, 64, dx, dy, 64, 64);
          }
          // Continue the rock along exposed sides, including concave corners.
          if (!west) {
            ctx.drawImage(image, 320, 256, 16, 64, dx, dy-32, 16, 64);
            ctx.drawImage(image, 320, 320, 16, 64, dx, dy, 16, 64);
          }
          if (!east) {
            ctx.drawImage(image, 496, 256, 16, 64, dx+48, dy-32, 16, 64);
            ctx.drawImage(image, 496, 320, 16, 64, dx+48, dy, 16, 64);
          }
        }
        const ring = beach ? beachRing(mask, x, y) : 0;
        if (ring === 2) { ctx.drawImage(images.beachSoft, 0, 0, 64, 64, dx, dy, 64, 64); continue; }
        // Wet sand on the shoreline tiles keeps the same rounded edge art.
        ctx.drawImage(ring === 1 ? images.wet : image, sourceX, sy, 64, 64, dx, dy - (elevated ? 64 : 0), 64, 64);
      }
    }
  }

  function drawStair(mask, stair) {
    if (!inside(mask, stair.x, stair.y)) return;
    const x = MARGIN + stair.x * TILE;
    const y = MARGIN + stair.y * TILE;
    const top = y - TILE;
    const entersFromLeft = stair.dx > 0;
    const sourceX = entersFromLeft ? 0 : 192;

    // The north tile ends one level above the ramp. Its exposed face
    // occupies the upper half of the sprite; the lower half has its own rock.
    if (inside(mask, stair.x, stair.y-1)) {
      const west = inside(mask, stair.x-1, stair.y-1);
      const east = inside(mask, stair.x+1, stair.y-1);
      const column = west ? (east ? 1 : 2) : (east ? 0 : 3);
      ctx.drawImage(images.moss, 320 + column*TILE, 320, TILE, TILE, x, top, TILE, TILE);
    }

    ctx.drawImage(images.moss, sourceX, 256, TILE, TILE * 2, x, top, TILE, TILE * 2);
  }

  let placementCamera=null,returnCamera=null,cameraMap=null,lastCameraTime=null;
  function draw(map, pawn, time) {
    images = map.desert && desertImages ? desertImages : baseImages;
    const cameraDt=lastCameraTime===null?25:Math.min(50,Math.max(0,time-lastCameraTime));
    lastCameraTime=time;
    if(cameraMap!==map){placementCamera=null;returnCamera=null;cameraMap=map;}
    const tick = reducedMotion.matches ? 0 : Math.floor(time / 100);
    // Camera zoom changes the visible world span; HTML menus remain at their native size.
    const zoom = Math.max(.95, Math.min(1.45, canvas.clientHeight / 710)) * (canvas.viewZoom || 1);
    const w = Math.max(1, Math.round(canvas.clientWidth / zoom));
    const h = Math.max(1, Math.round(canvas.clientHeight / zoom));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h; ctx.imageSmoothingEnabled = false;
    }
    const world = SIZE * TILE + MARGIN * 2;
    const offset = (feet, span) => MARGIN + feet*TILE - span/2;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle='#47aba9';ctx.fillRect(0,0,canvas.width,canvas.height);
    let cameraX = Math.round(offset(pawn.x,w)), cameraY = Math.round(offset(pawn.depth(map),h));
    const placing=map.construction?.job?.phase==='placing';
    if(placing){
      returnCamera=null;
      if(!placementCamera||!canvas.touchPlacement)placementCamera={x:cameraX,y:cameraY,targetX:cameraX,targetY:cameraY};
      placementCamera.x+=(placementCamera.targetX-placementCamera.x)*.22;
      placementCamera.y+=(placementCamera.targetY-placementCamera.y)*.22;
      cameraX=Math.round(placementCamera.x);cameraY=Math.round(placementCamera.y);
    }else{
      if(placementCamera)returnCamera={x:placementCamera.x,y:placementCamera.y};
      placementCamera=null;canvas.touchPlacement=false;
      if(returnCamera){
        // Ease from the selected plot back to the moving worker without snapping.
        const blend=reducedMotion.matches?1:1-Math.exp(-cameraDt/180);
        returnCamera.x+=(cameraX-returnCamera.x)*blend;
        returnCamera.y+=(cameraY-returnCamera.y)*blend;
        if(Math.hypot(cameraX-returnCamera.x,cameraY-returnCamera.y)<.75)returnCamera=null;
        else{cameraX=Math.round(returnCamera.x);cameraY=Math.round(returnCamera.y);}
      }
    }
    canvas.placementPointer=()=>{
      const bounds=canvas.getBoundingClientRect();
      return {clientX:bounds.left+bounds.width/2,clientY:bounds.top+bounds.height/2};
    };
    canvas.panPlacement=(dx,dy)=>{
      if(!placing)return;
      const bounds=canvas.getBoundingClientRect();
      placementCamera.targetX=Math.max(MARGIN-w/2,Math.min(world-MARGIN-w/2,placementCamera.targetX-dx*w/bounds.width*.55));
      placementCamera.targetY=Math.max(MARGIN-h/2,Math.min(world-MARGIN-h/2,placementCamera.targetY-dy*h/bounds.height*.55));
    };
    canvas.worldToScreen=point=>{
      const x=Math.floor(point.x),y=Math.floor(point.y);
      return {x:MARGIN+point.x*TILE-cameraX,y:MARGIN+(point.y-(map.heights[y]?.[x]===undefined?0:mountainHeight(map,x,y,point.x-x)))*TILE-cameraY};
    };
    canvas.screenToWorld=point=>({x:(point.x+cameraX-MARGIN)/TILE,y:(point.y+cameraY-MARGIN)/TILE});
    ctx.translate(-cameraX, -cameraY);
    // Include sprites rooted outside the viewport (canopies, roofs and foam).
    const view = {
      left: Math.max(0, Math.floor((cameraX-MARGIN)/TILE)-2),
      top: Math.max(0, Math.floor((cameraY-MARGIN)/TILE)-2),
      right: Math.min(SIZE, Math.ceil((cameraX+w-MARGIN)/TILE)+2),
      bottom: Math.min(SIZE, Math.ceil((cameraY+h-MARGIN)/TILE)+6+map.layers.length),
    };
    ctx.strokeStyle = '#c0f0dc32';
    ctx.lineWidth = 2;
    // Repeat water details over the visible ocean, including outside the island grid.
    for(let gy=Math.floor(cameraY/180)-1;gy<=Math.ceil((cameraY+h)/180);gy++)for(let gx=Math.floor(cameraX/180)-1;gx<=Math.ceil((cameraX+w)/180);gx++){
      const seed=Math.abs(Math.sin(gx*127.1+gy*311.7)),x=gx*180+seed*100,y=gy*180+seed*73;
      if(inside(map.surface,Math.floor((x-MARGIN)/TILE),Math.floor((y-MARGIN)/TILE)))continue;
      const sway=Math.sin(tick*.13+gx+gy)*4;
      ctx.beginPath();ctx.moveTo(x+sway,y);ctx.lineTo(x+9+sway,y-3);ctx.lineTo(x+15+sway,y-3);ctx.stroke();
    }
    if(typeof oceanScenery==='function'){
      const scenery=oceanScenery(map),has=(x,y)=>scenery.tiles.has(x+','+y);
      const left=Math.floor((cameraX-MARGIN)/TILE)-2,right=Math.ceil((cameraX+w-MARGIN)/TILE)+2;
      const top=Math.floor((cameraY-MARGIN)/TILE)-2,bottom=Math.ceil((cameraY+h-MARGIN)/TILE)+2;
      for(const key of scenery.tiles){
        const [x,y]=key.split(',').map(Number);if(x<left||x>right||y<top||y>bottom)continue;
        drawSprite('foam',tick%16,192,192,MARGIN+x*TILE-64,MARGIN+y*TILE-64,192,192);
      }
      for(const key of scenery.tiles){
        const [x,y]=key.split(',').map(Number);if(x<left||x>right||y<top||y>bottom)continue;
        const west=has(x-1,y),east=has(x+1,y),north=has(x,y-1),south=has(x,y+1);
        const sx=!west&&!east?192:!west?0:!east?128:64,sy=!north&&!south?192:!north?0:!south?128:64;
        ctx.drawImage(images.terrain,sx,sy,64,64,MARGIN+x*TILE,MARGIN+y*TILE,64,64);
      }
      for(const rock of scenery.rocks)if(rock.x>=left&&rock.x<=right&&rock.y>=top&&rock.y<=bottom)
        drawSprite('waterRock',(tick+rock.phase)%16,64,64,MARGIN+rock.x*TILE,MARGIN+rock.y*TILE,64,64);
    }
    // Foam is drawn under the shore so only its outer rim remains visible.
    for (let y = view.top; y < view.bottom; y++) for (let x = view.left; x < view.right; x++) {
      if (inside(map.surface, x, y) && [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => !inside(map.surface,x+dx,y+dy))) {
        drawSprite('foam', tick % 16, 192, 192, MARGIN+x*TILE-64, MARGIN+y*TILE-64, 192, 192);
      }
    }
    terrain(map.surface, images.wet, view);
    const dry = map.dry;
    const beach = Boolean(map.desert && images.beachSoft && images.sandRipples);
    terrain(dry, images.terrain, view, false, [], beach);
    // Soft patches of a second grass palette enrich open spaces.
    for (let y = view.top; y < view.bottom; y++) for (let x = view.left; x < view.right; x++) {
      if (!dry[y][x] || map.raised[y][x] || map.paths[y][x]) continue;
      if ([[1,0],[-1,0],[0,1],[0,-1]].every(([dx,dy]) => inside(dry,x+dx,y+dy))) {
        const variation = Math.sin(x*.7+y*.9+map.theme);
        if (variation > .2) ctx.drawImage(images.grass,64,64,64,64,MARGIN+x*TILE,MARGIN+y*TILE,64,64);
      }
    }
    // Darker sand scattered over the open dunes, away from the beach band.
    if (beach) {
      const seed = map.seed ?? map.theme;
      for (let y = view.top; y < view.bottom; y++) for (let x = view.left; x < view.right; x++) {
        if (!dry[y][x] || map.raised[y][x] || map.paths[y][x] || beachRing(dry,x,y)) continue;
        const n = Math.sin(x*.62+seed*1.7) + Math.sin(y*.71-seed*2.3) + Math.sin((x+y)*.37+seed);
        if (n > 1.5) ctx.drawImage(images.sandShade,0,0,64,64,MARGIN+x*TILE,MARGIN+y*TILE,64,64);
      }
      // Dune ripples: short wavy marks scattered at random, fixed for each world.
      for (let y = view.top; y < view.bottom; y++) for (let x = view.left; x < view.right; x++) {
        if (!dry[y][x] || map.raised[y][x] || map.paths[y][x] || beachRing(dry,x,y)) continue;
        let h = Math.imul(x+1,73856093) ^ Math.imul(y+1,19349663) ^ Math.imul(seed+1,83492791);
        h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); h = (h ^ (h >>> 15)) >>> 0;
        if (h % 100 >= 22) continue;
        const ripple = images.sandRipples[(h >>> 8) % images.sandRipples.length];
        const rx = MARGIN + x*TILE + (h >>> 12) % (TILE - ripple.width + 1), ry = MARGIN + y*TILE + (h >>> 18) % (TILE - ripple.height + 1);
        if ((h >>> 24) & 1) {
          ctx.save(); ctx.translate(rx + ripple.width, ry); ctx.scale(-1, 1); ctx.drawImage(ripple, 0, 0); ctx.restore();
        } else ctx.drawImage(ripple, rx, ry);
      }
    }
    const encounter=map.encounter;
    const fighters=encounter?[...encounter.coins.map(coin=>({...coin,...resourceDropMotion(coin,Date.now())})),...encounter.enemies,...encounter.effects]:
      [...(map.homeInventory?.drops || []).map(drop=>({...drop,...resourceDropMotion(drop,Date.now()),kind:drop.kind || 'wood'})),...(map.homeEffects || [])];
    const raidNodes=map.raid?.nodes()||[];
    // Rocks in the water lie at sea level: paint them before boats so hulls float over them.
    for(const item of map.decorations)if(item.kind==='waterRock'&&item.x>=view.left&&item.x<view.right&&item.y>=view.top&&item.y<view.bottom)
      drawSprite('waterRock',(tick+item.phase)%16,64,64,MARGIN+item.x*TILE,MARGIN+item.y*TILE,64,64);
    // Boats can be outside the terrain grid while their sprites are visible.
    // Draw water actors independently from the terrain-row clipping pass.
    for(const boat of raidNodes.filter(item=>item.kind==='raidBoat'))boat.drawRaid(ctx,images,MARGIN,TILE);
    const actors = [...map.decorations.filter(item=>item.kind!=='waterRock'), ...map.sheep, ...raidNodes.filter(item=>item.kind!=='raidBoat'), ...(map.raid?.active?[]:(map.npcs || [])), ...fighters, ...(encounter?.hp===0||map.raid?.active?[]:[pawn])].filter(item =>
      item.x+(item.kind==='house'?getBuildingModel(item.model).width/TILE:0) >= view.left && item.x < view.right && item.y >= view.top && item.y < view.bottom);
    // Gold occludes actors only behind its footprint (.55 center - .24 depth).
    const work=map.construction?.job;
    if(work?.site&&['walking','building'].includes(work.phase))
      actors.push({kind:'worksiteFence',x:work.site.x,y:work.site.y+1,hill:0,site:work.site,model:work.model});
    // Use the feet for depth on every frame, including all demolition swings.
    const base = item => item === pawn || item.kind === 'npc' || item.kind === 'raidActor' || fighters.includes(item) ? item.y :
      item.y + ({tree:item.variant <= 2 ? .92 : .71, house:.68, tower:.57, mine:.7, villageHouse:.7, villageTower:.7, sheep:.33, bush:.05, gold:.31, rock:rockFootprint(item).y-item.y-rockFootprint(item).ry, worksiteFence:.25}[item.kind] ?? .55);
    const level = item => item === pawn || item.kind === 'npc' || item.kind === 'raidActor' || fighters.includes(item)
      ? map.heights[Math.floor(item.y)]?.[Math.floor(item.x)] || 0
      : item.hill || 0;
    actors.sort((a,b) => Math.floor(base(a)) - Math.floor(base(b)) ||
      level(a) - level(b) || base(a) - base(b));
    const ramps = map.layers.map((_,index) =>
      map.stairs.filter(s => map.heights[s.y][s.x] === index+1));
    // Offscreen worksite markers must never block residents in visible rows.
    const residents=new Map();
    for(const actor of actors){
      const row=Math.floor(base(actor)),height=level(actor);
      if(row<view.top||row>=view.bottom||height<0||height>map.layers.length)continue;
      const key=row+':'+height;
      if(!residents.has(key))residents.set(key,[]);
      residents.get(key).push(actor);
    }
    for (let row = view.top; row < view.bottom; row++) {
      const strip = {...view, top:row, bottom:row+1};
      function drawResidents(height) {
        // Paint the incline before actors on either landing, including
        // the frame before their feet cross into the ramp's tile.
        if (ramps[height]) {
          ctx.save();
          ctx.translate(0,-height*TILE);
          for (const ramp of ramps[height]) {
            if (ramp.y === row && ramp.x >= view.left && ramp.x < view.right)
              drawStair(map.layers[height], ramp);
          }
          ctx.restore();
        }
        for(const actor of residents.get(row+':'+height)||[])drawActor(actor);
      }
      drawResidents(0);
      for (const [index, layer] of map.layers.entries()) {
        ctx.save();
        ctx.translate(0,-index*TILE);
        terrain(layer, images.moss, strip, true, ramps[index]);
        ctx.restore();
        drawResidents(index+1);
      }
    }
    function drawWorksiteFence(site,model){
      const x=MARGIN+site.x*TILE,y=MARGIN+site.y*TILE;
      // Enclose the house's ground footprint, not the tall roof sprite.
      const width=getBuildingModel(model).width,depth=TILE,margin=12;
      const left=x-margin,right=x+width+margin,back=y-margin,front=y+depth+margin;
      const entrance=x+width/2,opening=48;
      const clear=(ax,ay,bx=ax,by=ay)=>!fenceTouchesMountain(map,
        {x:(ax-MARGIN)/TILE,y:(ay-MARGIN)/TILE},{x:(bx-MARGIN)/TILE,y:(by-MARGIN)/TILE});
      const horizontal=(from,to,base)=>{
        const length=to-from,segments=Math.max(1,Math.ceil(length/48));
        for(let i=0;i<segments;i++){
          const start=Math.round(from+i*length/segments),end=Math.round(from+(i+1)*length/segments);
          if(!clear(start-4,base,end+4,base))continue;
          // Keep all rail pieces the same height and join them at their posts.
          ctx.drawImage(images.fenceHorizontal,start-8,base-44,end-start+16,44);
        }
      };
      const vertical=(px,from,to)=>{
        const segments=Math.max(1,Math.ceil((to-from)/48));
        for(let i=0;i<segments;i++){
          const start=Math.round(from+i*(to-from)/segments),end=Math.round(from+(i+1)*(to-from)/segments);
          if(clear(px,start,px,end))ctx.drawImage(images.fenceVertical,px-8,start-24,16,end-start+24);
        }
      };
      horizontal(left,right,back);
      vertical(left,back,front);vertical(right,back,front);
      horizontal(left,entrance-opening/2,front);
      horizontal(entrance+opening/2,right,front);
      // Open leaves fold inward, leaving the approach at the center of the house clear.
      vertical(entrance-opening/2,front-28,front);
      vertical(entrance+opening/2,front-28,front);
      for(const px of [left,entrance-opening/2,entrance+opening/2,right])
        if(clear(px,front))ctx.drawImage(images.fencePost,px-8,front-31,16,31);
    }
    function drawActor(item) {
      if(item.drawRaid){item.drawRaid(ctx,images,MARGIN,TILE);return;}
      if(item.kind==='npc'){drawHomeNpc(ctx,images,map,item,MARGIN,TILE);return;}
      if(item.kind==='worksiteFence'){drawWorksiteFence(item.site,item.model);return;}
      if (item === pawn) { pawn.draw(ctx, images, map, MARGIN, TILE); return; }
      if(fighters.includes(item)){
        const col=Math.floor(item.x),row=Math.floor(item.y);
        const lift=mountainHeight(map,col,row,item.x-col);
        ctx.save();ctx.translate(MARGIN+item.x*TILE,MARGIN+(item.y-lift)*TILE);
        if(['gnome','yellowGnome','bear','snake','hyena','minotaur'].includes(item.kind)){
          const config=item.config||hammerGnome;
          if(encounter.selected===item){
            ctx.strokeStyle='#ffe28a';ctx.lineWidth=2;
            ctx.beginPath();ctx.ellipse(0,0,19,8,0,0,Math.PI*2);ctx.stroke();
          }
          const attacking=item.phase==='strike'||item.phase==='recover';
          const desert=desertEnemies[item.kind];
          if(desert){
            // Desert sheets: square frames whose feet rest on the bottom edge; the swing lands on desert.impact.
            const sheet=images[item.kind+(attacking?'Strike':item.moving?'Run':'Idle')];
            const size=sheet.height,frames=sheet.width/size,k=desert.impact;
            let frame;
            if(item.phase==='strike')frame=item.clock<config.windup?Math.min(k-1,Math.floor(item.clock/config.windup*k)):k;
            else if(item.phase==='recover')frame=Math.min(frames-1,k+1+Math.floor(item.clock/Math.max(.01,config.rest)*(frames-k-1)));
            else frame=Math.floor(item.clock*(item.moving?12:8))%frames;
            // Every frame keeps the creature's ground point at the same spot (the world position), with a soft shadow.
            ctx.fillStyle='rgba(60,45,30,.22)';ctx.beginPath();
            ctx.ellipse(0,0,desert.shadow[0]*desert.scale,desert.shadow[1]*desert.scale,0,0,Math.PI*2);ctx.fill();
            ctx.save();ctx.scale(item.facing*desert.scale,desert.scale);
            ctx.drawImage(sheet,frame*size,0,size,size,-size/2,-size+desert.ground,size,size);
            ctx.restore();
            const half=desert.bar/2;
            ctx.fillStyle='#321e23';ctx.fillRect(-half-1,desert.barY,desert.bar+2,5);
            ctx.fillStyle='#df7157';ctx.fillRect(-half,desert.barY+1,desert.bar*Math.max(0,item.hp)/config.hp,3);
            ctx.restore();return;
          }
          const prefix=item.kind==='bear'?'bear':item.kind==='yellowGnome'?'yellow':'gnome';
          const sheet=images[prefix+(attacking?'Strike':item.moving?'Run':'Idle')];
          const size=sheet.height, frames=sheet.width/size;
          // One extracted swing: anticipation 0..2, downswing 3..4, recovery 5..6.
          // Contact is frame 4, held at the exact moment encounter applies damage.
          let frame;
          if(item.phase==='recover') {
            frame=item.clock<.06?4:5+Math.min(1,Math.floor((item.clock-.06)/Math.max(.01,hammerGnome.rest-.06)*2));
          } else if(item.phase==='strike') {
            frame=item.clock<hammerGnome.windup
              ? Math.min(2,Math.floor(item.clock/hammerGnome.windup*3))
              : 3+Math.min(1,Math.floor((item.clock-hammerGnome.windup)/hammerGnome.impact*2));
          } else frame=Math.floor(item.clock*10)%frames;
          if(item.kind!=='gnome')frame=item.phase==='recover'?Math.min(11,9+Math.floor(item.clock/config.rest*3)):item.phase==='strike'?Math.min(8,Math.floor(item.clock/(config.windup+config.impact)*9)):Math.floor(item.clock*10)%frames;
          if(item.kind==='bear'){
            // Slow anticipation; accelerate only the final downswing and follow-through.
            if(item.phase==='strike')frame=item.clock<config.windup
              ?Math.min(5,Math.floor(item.clock/config.windup*6))
              :Math.min(6,6+Math.floor((item.clock-config.windup)/config.impact));
            else if(item.phase==='recover')frame=item.clock<.20?Math.min(11,6+Math.floor(item.clock/.04)):0;
            else frame=Math.floor(item.clock*(item.moving?6:8))%frames;
          }
          frame=Math.min(frames-1,frame);
          const enemyScale=item.kind==='bear'?1.4:1;
          ctx.scale(item.facing*enemyScale,enemyScale);
          if(item.kind==='yellowGnome'){
            // Keep the actor centered; omit the projectile already baked into the GIF.
            const crop=attacking&&[9,10].includes(frame%12)?104:120;
            ctx.drawImage(sheet,frame*size,0,crop,size,-58,-size/2-27,crop,size);
          }else ctx.drawImage(sheet,frame*size,0,size,size,-size/2,-size/2-27,size,size);
          ctx.fillStyle='#321e23';ctx.fillRect(-17,-62,34,5);
          ctx.fillStyle='#df7157';ctx.fillRect(-16,-61,32*item.hp/config.hp,3);
        }else if(item.kind==='enemyShot'){
          if(item.sprite==='bone'){
            // The hyena's thrown bone (the pack's own bone sprite) spins end over end.
            const bone=images.hyenaBone;
            ctx.translate(0,-14);ctx.rotate((item.age||0)*16);ctx.drawImage(bone,-bone.width/2,-bone.height/2);
          }else{
          ctx.fillStyle='#615b43';ctx.strokeStyle='#26343d';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,-12,6,0,Math.PI*2);ctx.fill();ctx.stroke();
          }
        }else if(item.kind==='goldDrop'||item.kind==='stoneDrop'||item.kind==='wood'){
          ctx.translate(0,-(item.hop||0));ctx.rotate(item.tilt||0);
          ctx.scale(item.pop??1,item.pop??1);
          if(item.kind==='goldDrop')ctx.drawImage(images.goldDrop,-12,-18,24,24);
          else if(item.kind==='stoneDrop')ctx.drawImage(images.stoneDrop,-24,-32,48,48);
          else ctx.drawImage(images.wood,-24,-32,48,48);
        }else if(item.kind==='coin'){
          ctx.translate(0,-(item.hop||0));ctx.rotate(item.tilt||0);
          ctx.scale(item.pop??1,item.pop??1);
          ctx.drawImage(images.coin,-20,-30,40,40);
        }else if(item.kind==='dust'){
          const sheet=images.dust,size=sheet.height,frames=sheet.width/size;
          const frame=Math.min(frames-1,Math.floor((1-item.left/item.duration)*frames));
          ctx.drawImage(sheet,frame*size,0,size,size,-48,-64,96,96);
        }else if(item.kind==='arrow'){
          ctx.translate(0,-(item.arc||0));ctx.rotate(item.angle||0);ctx.drawImage(images.arrow,-32,-32,64,64);
        }else{
          const sheet=images.monkEffect,size=sheet.height;
          const frame=Math.min(sheet.width/size-1,Math.floor((.35-item.left)/.35*sheet.width/size));
          ctx.drawImage(sheet,frame*size,0,size,size,-size/2,-size/2,size,size);
        }
        ctx.restore();return;
      }
      const x = MARGIN + item.x * TILE, y = MARGIN + item.y * TILE - (item.hill || 0)*TILE;
      if (item.kind === 'tree' && !item.removed && item.felled) ctx.drawImage(images['stump'+item.variant],x-40,y-112,144,192);
      if (item.kind === 'tree' && !item.removed && !item.felled) {
        let alpha = 1;
        if (map.desert) {
          // A cactus turns translucent while the player stands right behind it, so he is never lost behind one.
          const feetX = MARGIN + pawn.x*TILE, feetY = MARGIN + pawn.depth(map)*TILE;
          const ground = y + (item.variant <= 2 ? 59 : 45);
          const covered = level(pawn) === level(item) && base(pawn) < base(item) &&
            Math.abs(feetX-(x+32)) < 48 && feetY > ground-110;
          const target = covered ? .4 : 1, previous = buildingOpacity.get(item) ?? 1;
          alpha = reducedMotion.matches ? target : previous + (target-previous)*(1-Math.exp(-cameraDt/90));
          buildingOpacity.set(item, alpha);
        }
        ctx.save(); ctx.globalAlpha = alpha;
        drawSprite('tree'+item.variant, ((map.desert?Math.floor(tick/3):tick)+item.phase)%8, images['tree'+item.variant].width/8, images['tree'+item.variant].height, x-40,y-112,144,192);
        ctx.restore();
      }
      if (item.kind === 'bush') drawSprite('bush'+item.variant, (tick+item.phase)%8, 128,128,x-16,y-32,96,96);
      if (item.kind === 'sheep') {
        ctx.save(); ctx.translate(x+32,y); ctx.scale(item.facing,1);
        drawSprite(item.walking ? 'sheepMove' : 'sheep',(tick+item.phase)%(item.walking ? 4 : 6),128,128,-48,-32,96,96);
        ctx.restore();
      }
      if (item.kind === 'tower' || item.kind === 'house') {
        const model=item.kind==='tower'?{width:128,height:256}:getBuildingModel(item.model);
        const sprite=item.kind==='tower'?'tower':item.color?buildingSprite(item.model||'House1',item.color,item.tilted):map.name==='Lar'?'houseBlack':'house';
        const pawnX=MARGIN+pawn.x*TILE,pawnY=MARGIN+pawn.depth(map)*TILE;
        const top=y-(model.height-TILE),bottom=y+TILE;
        const covered=level(pawn)===level(item)&&base(pawn)<base(item)&&
          pawnX+22>x+10&&pawnX-22<x+model.width-10&&pawnY>top&&pawnY-70<bottom;
        const target=covered?.4:1;
        const previous=buildingOpacity.get(item)??1;
        const opacity=reducedMotion.matches?target:previous+(target-previous)*(1-Math.exp(-cameraDt/90));
        buildingOpacity.set(item,opacity);
        ctx.save();ctx.globalAlpha=opacity;
        ctx.drawImage(images[sprite],x,top,model.width,model.height);
        ctx.restore();
      }
      if (item.kind === 'villageHouse') ctx.drawImage(images.villageHouse, x, y-120, 128, 192);
      // The tower sheet has four 256 px frames; the flags wave while the tower itself stays still.
      if (item.kind === 'villageTower') drawSprite('villageTower', (tick+item.phase)%4, 256, 192, x-64, y-120, 256, 192);
      if (item.kind === 'mine') {
        const state = item.state || 'active', blast = state === 'destroying' ? item.clock : 0;
        // The mine shakes, then collapses into rubble at the height of the explosion.
        const shake = blast ? Math.round(Math.sin(blast*70) * 3 * (1-blast/.9)) : 0;
        const ruined = state === 'ruin' || blast >= .35;
        ctx.drawImage(ruined ? images.mineRuin : images.mineActive, x+shake, y-64, 192, 128);
        if (blast) {
          const frame = Math.min(8, Math.floor(blast/.9*9));
          ctx.drawImage(images.mineBlast, frame*192, 0, 192, 192, x-24, y-112, 240, 240);
        }
        if (state === 'active') {
          ctx.fillStyle = '#321e23'; ctx.fillRect(x+70, y-74, 52, 7);
          ctx.fillStyle = '#e0a23a'; ctx.fillRect(x+72, y-72, 48*Math.max(0, item.hp)/item.maxHp, 3);
        }
      }
      if (item.kind === 'gold' && !item.felled) {
        const variant = item.variant % 2 === 0 ? 6 : 5;
        const crop = variant === 6 ? {x:17,y:17,width:92,height:81} : {x:28,y:20,width:74,height:80};
        const width = Math.round(crop.width*.875), height = Math.round(crop.height*.875);
        ctx.drawImage(images['goldStone'+variant],crop.x,crop.y,crop.width,crop.height,
          x+32-width/2,y+35-height,width,height);
      }
      if (item.kind === 'rock' && !item.felled) {
        if(item.variant>=3)ctx.drawImage(item.variant===3?images.rockCluster:images.rockChunk,x-8,y-28,80,80);
        else {const size=64*rockScale(item);ctx.drawImage(images.rock,x+32-size/2,y+35-size*.55,size,size);}
      }
    }
    const construction=map.construction;
    if(construction?.job){
      const job=construction.job,site=job.site||construction.preview;
      if(site){
        const model=getBuildingModel(job.model);
        const x=MARGIN+site.x*TILE,y=MARGIN+site.y*TILE-(model.height-TILE);
        if(job.phase==='placing'){
          // Preview and worksite share the same rear fence and house origin.
          // The placement indicator measures the building sprite, excluding the fence margin.
          ctx.save();
          ctx.globalAlpha=.35;
          ctx.drawImage(images[buildingSprite(job.model||'House1',job.color,job.tilted)],x,y,model.width,model.height);
          ctx.globalAlpha=.85;
          ctx.fillStyle=site.valid?'#90d99a33':'#e25b5b55';
          ctx.fillRect(x,y,model.width,model.height);
          ctx.drawImage(images.constructionMarker,x,y,model.width,model.height);
          ctx.restore();
        }else if(job.phase==='building'){
          const sheet=images.dust,size=sheet.height,frames=sheet.width/size;
          const columns=model.width/TILE;
          for(let i=0;i<columns*2;i++){
            const frame=Math.floor((job.elapsed*12+i*3)%frames);
            ctx.drawImage(sheet,frame*size,0,size,size,x-16+(i%columns)*64,y+model.height-144+Math.floor(i/columns)*48,128,128);
          }
        }

      }
    }
    // World-anchored clouds drift over the whole scene, island included, as the last world layer.
    ctx.save();ctx.globalAlpha=.82;
    const cloudGapX=620,cloudGapY=430,drift=reducedMotion.matches?0:time*.012;
    for(let row=Math.floor((cameraY-220)/cloudGapY);row<=Math.ceil((cameraY+h)/cloudGapY);row++){
      const shift=drift*(.8+Math.abs(Math.sin(row*2.17))*.35);
      for(let col=Math.floor((cameraX-shift-420)/cloudGapX);col<=Math.ceil((cameraX+w-shift)/cloudGapX);col++){
        const seed=Math.abs(Math.sin(col*127.1+row*311.7)),width=250+Math.floor(seed*90);
        const x=col*cloudGapX+shift+seed*190,y=row*cloudGapY+Math.abs(Math.sin(col*73.3+row*19.7))*150;
        ctx.drawImage(images.cloud,Math.round(x),Math.round(y),width,Math.round(width*images.cloud.height/images.cloud.width));
      }
    }
    ctx.restore();
  }

  return draw;
}
