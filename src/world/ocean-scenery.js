/* Stable ocean decoration, separate from walkable terrain and saved buildings. */
function oceanScenery(map){
 if(map.oceanScenery)return map.oceanScenery;
 const size=map.land.length,tiles=new Set(),rocks=[],solid=new Set();
 let seed=(map.theme||0)+2166136261;
 for(const row of map.land)for(const cell of row)seed=Math.imul(seed^(cell?1:0),16777619)>>>0;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const clear=(x,y)=>{for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(map.land[y+dy]?.[x+dx])return false;return true;};
 for(let gy=-12;gy<size+12;gy+=5)for(let gx=-12;gx<size+12;gx+=5){
  const x=gx+Math.floor(random()*3),y=gy+Math.floor(random()*3),kind=random();
  if(kind>.8||!clear(x,y))continue;
  if(kind<.58){
   const shape=random()<.5?[[0,0],[1,0],[0,1],[1,1]]:[[0,0],[1,0],[0,1],[1,1],[2,1],[1,2],[2,2]];
   if(!shape.every(([dx,dy])=>clear(x+dx,y+dy)))continue;
   for(const [dx,dy] of shape){const key=(x+dx)+','+(y+dy);tiles.add(key);solid.add(key);}
  }else{rocks.push({x,y,phase:Math.floor(random()*16)});solid.add(x+','+y);}
 }
 return map.oceanScenery={tiles,rocks,solid};
}
