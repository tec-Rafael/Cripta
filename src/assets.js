async function loadImages() {
  const ASSETS = 'assets/tiny-swords/';
  const images = {};
  const sources = {
    yellowIdle:'../enemies/yellow-gnome/Idle.png',yellowRun:'../enemies/yellow-gnome/Run.png',yellowStrike:'../enemies/yellow-gnome/Strike.png',
    bearIdle:'../enemies/bear/Idle.png',bearRun:'../enemies/bear/Run.png',bearStrike:'../enemies/bear/Strike.png',
    snakeIdle:'../enemies/snake/Idle.png',snakeRun:'../enemies/snake/Run.png',snakeStrike:'../enemies/snake/Strike.png',
    hyenaBone:'../enemies/hyena/Bone.png',
    hyenaIdle:'../enemies/hyena/Idle.png',hyenaRun:'../enemies/hyena/Run.png',hyenaStrike:'../enemies/hyena/Strike.png',
    minotaurIdle:'../enemies/minotaur/Idle.png',minotaurRun:'../enemies/minotaur/Run.png',minotaurStrike:'../enemies/minotaur/Strike.png',
    fenceHorizontal:'../fences/fence-v4-horizontal.png',
    fenceVertical:'../fences/fence-v4-vertical.png',
    fencePost:'../fences/fence-v4-post.png',
    pawnBuild:'Units/Black Units/Pawn/Pawn_Interact Hammer.png',
    constructionMarker:'UI Elements/UI Elements/Cursors/Cursor_04.png',
    pawnMine:'Units/Black Units/Pawn/Pawn_Interact Pickaxe.png',
    goldStone5:'Terrain/Resources/Gold/Gold Stones/Gold Stone 5.png',
    goldStone6:'Terrain/Resources/Gold/Gold Stones/Gold Stone 6.png',
    goldDrop:'../ui/gold-small.png',
    stoneDrop:'Terrain/Decorations/Rocks/Rock1.png',
    stoneDepositLarge:'../ui/stone-deposit-large.png',
    pawnChop:'Units/Black Units/Pawn/Pawn_Interact Axe.png',
    wood:'Terrain/Resources/Wood/Wood Resource/Wood Resource.png',
    raidBoat:'../boats/boat-empty.png',
    raidFire:'Particle FX/Fire_01.png',raidExplosion:'Particle FX/Explosion_01.png',
    dust:'Particle FX/Dust_01.png',
    coin:'../ui/gold-coin.png',
    gnomePortrait:'../enemies/gnome/Badge.png',
    gnomeIdle:'../enemies/gnome/Idle.png',
    gnomeRun:'../enemies/gnome/Run.png',
    gnomeStrike:'../enemies/gnome/Strike-Combat.png',
    knightAttack:'Units/Blue Units/Warrior/Warrior_Attack1.png',
    knightGuard:'Units/Blue Units/Warrior/Warrior_Guard.png',
    lancerAttack:'Units/Blue Units/Lancer/Lancer_Right_Attack.png',
    lancerUp:'Units/Blue Units/Lancer/Lancer_Up_Attack.png',
    lancerDown:'Units/Blue Units/Lancer/Lancer_Down_Attack.png',
    monkAttack:'Units/Blue Units/Monk/Heal.png',
    monkEffect:'Units/Blue Units/Monk/Heal_Effect.png',
    archerAttack:'Units/Blue Units/Archer/Archer_Shoot.png',
    arrow:'Units/Blue Units/Archer/Arrow.png',
    pawnIdle: 'Units/Black Units/Pawn/Pawn_Idle.png',
    pawnRun: 'Units/Black Units/Pawn/Pawn_Run.png',
    terrain: 'Terrain/Tileset/Tilemap_color1.png',
    wet: 'Terrain/Tileset/Tilemap_color5.png',
    grass: 'Terrain/Tileset/Tilemap_color2.png',
    moss: 'Terrain/Tileset/Tilemap_color4.png',
    foam: 'Terrain/Tileset/Water Foam.png',
    water: 'Terrain/Tileset/Water Background color.png',
    tree: 'Terrain/Resources/Wood/Trees/Tree1.png',
    bush: 'Terrain/Decorations/Bushes/Bushe1.png',
    rock: 'Terrain/Decorations/Rocks/Rock1.png',
    rockCluster: 'Terrain/Decorations/Rocks/Rock2.png',
    rockChunk: 'Terrain/Decorations/Rocks/Rock4.png',
    waterRock: 'Terrain/Decorations/Rocks in the Water/Water Rocks_01.png',
    mineActive: '../tiny-swords-classic/Buildings/Gold Mine/GoldMine_Active.png',
    mineRuin: '../tiny-swords-classic/Buildings/Gold Mine/GoldMine_Destroyed.png',
    mineBlast: '../tiny-swords-classic/Effects/Explosion/Explosions.png',
    villageHouse: '../tiny-swords-classic/Buildings/Knights/House/House_Yellow.png',
    villageTower: '../tiny-swords-classic/Buildings/Goblins/Wood_Tower/Wood_Tower_Red.png',
    sheep: 'Terrain/Resources/Meat/Sheep/Sheep_Idle.png',
    sheepMove: 'Terrain/Resources/Meat/Sheep/Sheep_Move.png',
    tower: 'Buildings/Black Buildings/Tower.png',
    house: 'Buildings/Blue Buildings/House1.png',
    houseBlack: 'Buildings/Black Buildings/House1.png',
    cloud: 'Terrain/Decorations/Clouds/Clouds_01.png',
  };
  for (const color of ['Blue','Red','Purple','Yellow']) sources['house'+color]='Buildings/'+color+' Buildings/House1.png';
  for(const [id,model] of Object.entries(buildingModels))for(const sprite of [id,model.tiltedSprite].filter(Boolean))
    for(const color of ['Blue','Red','Purple','Yellow'])
      sources['building'+sprite+color]='Buildings/'+color+' Buildings/'+sprite+'.png';
  for (const [name, folder] of Object.entries({
    knight:'Warrior/Warrior_', archer:'Archer/Archer_', monk:'Monk/', lancer:'Lancer/Lancer_',
  })) {
    sources[name+'Idle'] = 'Units/Blue Units/'+folder+'Idle.png';
    sources[name+'Run'] = 'Units/Blue Units/'+folder+'Run.png';
  }
  for (const tool of ['Hammer','Axe','Knife','Pickaxe','Wood','Gold']) {
    sources['pawnIdle'+tool] = 'Units/Black Units/Pawn/Pawn_Idle '+tool+'.png';
    sources['pawnRun'+tool] = 'Units/Black Units/Pawn/Pawn_Run '+tool+'.png';
  }
  for (let variant = 1; variant <= 4; variant++) {
    sources['stump'+variant] = 'Terrain/Resources/Wood/Trees/Stump '+variant+'.png';
    sources['tree'+variant] = `Terrain/Resources/Wood/Trees/Tree${variant}.png`;
    sources['bush'+variant] = `Terrain/Decorations/Bushes/Bushe${variant}.png`;
  }
  for (const color of ['Black','Blue','Red','Purple','Yellow']) {
    for (const [role, folder] of Object.entries({pawn:'Pawn/Pawn_',knight:'Warrior/Warrior_',archer:'Archer/Archer_',monk:'Monk/',lancer:'Lancer/Lancer_'})) {
      for (const action of ['Idle','Run']) sources['npc'+color+role+action]='Units/'+color+' Units/'+folder+action+'.png';
    }
  }
  for(const color of ['Blue','Red','Purple','Yellow'])for(const [role,path] of Object.entries({pawn:'Pawn/Pawn_Interact Hammer',knight:'Warrior/Warrior_Attack1',archer:'Archer/Archer_Shoot',lancer:'Lancer/Lancer_Right_Attack',monk:'Monk/Heal'}))sources['raid'+color+role]='Units/'+color+' Units/'+path+'.png';
  await Promise.all(Object.entries(sources).map(([key, path]) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => { images[key] = image; resolve(); };
    image.onerror = () => reject(new Error(`Não foi possível carregar ${path}`));
    image.src = ASSETS + path;
  })));
  return images;
}
