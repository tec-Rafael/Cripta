const buildingModels = {
  // tiltedSprite: same footprint drawn turned to the left, chosen with the arrow while placing.
  House1:{name:'Casa simples',width:128,height:192,tiltedSprite:'House2',cost:{coins:10,wood:10,gold:5,stone:5}},
  House3:{name:'Armazém',width:128,height:192,cost:{coins:20,wood:20,gold:10,stone:10}},
  Tower:{name:'Torre',width:128,height:256,cost:{coins:25,wood:25,gold:15,stone:15}},
  Barracks:{name:'Quartel',width:192,height:256,cost:{coins:35,wood:35,gold:20,stone:20}},
  Archery:{name:'Campo de arqueiros',width:192,height:256,cost:{coins:30,wood:30,gold:20,stone:20}},
  Monastery:{name:'Mosteiro',width:192,height:320,cost:{coins:45,wood:40,gold:30,stone:25}},
  Castle:{name:'Castelo',width:320,height:256,cost:{coins:75,wood:80,gold:50,stone:40}}
};
function getBuildingModel(id){return buildingModels[id]||buildingModels.House1;}
// Image key for a building, honoring the tilted variant when the model has one.
function buildingSprite(model,color,tilted){
  const id=buildingModels[model]?model:'House1';
  return 'building'+(tilted&&buildingModels[id].tiltedSprite||id)+color;
}
function buildingEntrance(site,model){return {x:site.x+getBuildingModel(model).width/128,y:site.y+1.5};}

function demolitionReturns(model){
  const cost=getBuildingModel(model).cost;
  return {wood:Math.floor(cost.wood/3),stone:Math.floor((cost.stone||0)/3)};
}
