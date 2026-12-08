/* Desert tile set for the Minotaur's world. It reuses the game's own atlases and
   replaces the ground (sand, sandstone cliffs, sand patches), dries the bushes and turns the trees into cacti. */
async function createDesertImages(images) {
  const sand = await new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = 'assets/tiny-swords-classic/Terrain/Ground/Tilemap_Flat.png';
  });
  if (!sand) return null;
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), {width, height});
  // Same 4x4 layout as the grass atlas: 3x3 nine-slice, single column and single row.
  function withSand(atlas, filter = 'none') {
    const out = canvas(atlas.width, atlas.height), ctx = out.getContext('2d');
    ctx.drawImage(atlas, 0, 0);
    ctx.clearRect(0, 0, 256, 256);
    ctx.filter = filter;
    ctx.drawImage(sand, 320, 0, 256, 256, 0, 0, 256, 256);
    return out;
  }
  // Elevation: sandstone cliffs and ramps, with sand on top of every plateau.
  function sandstone(atlas) {
    const out = canvas(atlas.width, atlas.height), ctx = out.getContext('2d');
    ctx.filter = 'sepia(.8) saturate(1.35) hue-rotate(-12deg) brightness(1.02)';
    ctx.drawImage(atlas, 0, 0);
    ctx.filter = 'none';
    ctx.clearRect(320, 0, 256, 256);
    ctx.drawImage(sand, 320, 0, 256, 256, 320, 0, 256, 256);
    return out;
  }
  function sandPatch() {
    const out = canvas(256, 256), ctx = out.getContext('2d');
    ctx.filter = 'brightness(1.07) saturate(.85)';
    ctx.drawImage(sand, 384, 64, 64, 64, 64, 64, 64, 64);
    return out;
  }
  // Plain 64 px sand tile with a tint on top: the beach's soft inner band and the scattered dark patches.
  function tile(filter, wetAlpha = 0) {
    const out = canvas(64, 64), ctx = out.getContext('2d');
    ctx.filter = filter;
    ctx.drawImage(sand, 384, 64, 64, 64, 0, 0, 64, 64);
    if (wetAlpha) {
      ctx.filter = 'brightness(.86) saturate(1.1)';
      ctx.globalAlpha = wetAlpha;
      ctx.drawImage(sand, 384, 64, 64, 64, 0, 0, 64, 64);
    }
    return out;
  }
  // Wavy marks in the atlas's own colors: a dark squiggle followed by a tan trail.
  function ripple(width, phase, amplitude) {
    const out = canvas(width, 10), ctx = out.getContext('2d');
    for (let x = 0; x < width; x++) {
      const y = 4 + Math.round(Math.sin(x*.42 + phase) * amplitude);
      ctx.fillStyle = x < width*.4 ? '#161c2e' : '#b29678';
      ctx.fillRect(x, y, 1, x < width*.4 ? 2 : 1);
      if (x >= width*.4 && x % 5 < 3) { ctx.fillStyle = '#fefa9d'; ctx.fillRect(x, y-1, 1, 1); }
    }
    return out;
  }
  // Bushes keep their sprite and sway, but dried out: brown, duller and a bit darker.
  function dry(sheet) {
    const out = canvas(sheet.width, sheet.height), ctx = out.getContext('2d');
    ctx.filter = 'sepia(1) saturate(1.3) hue-rotate(-14deg) brightness(.88)';
    ctx.drawImage(sheet, 0, 0);
    return out;
  }
  // Cacti stand where the trees would. Each variant has the tree's 8-frame, 144x192 layout (trunk
  // anchor at y=171 for variants 1-2 and y=157 for 3-4) and a stump for when it is cut down.
  const load = src => new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
  const cactusImages = {};
  for (let variant = 1; variant <= 4; variant++) {
    const [sheet, stump] = await Promise.all([
      load('assets/desert/cactus/Cactus' + variant + '.png'),
      load('assets/desert/cactus/Stump' + variant + '.png'),
    ]);
    if (sheet && stump) { cactusImages['tree' + variant] = sheet; cactusImages['stump' + variant] = stump; }
  }  return {
    ...images,
    ...cactusImages,
    bush1: dry(images.bush1), bush2: dry(images.bush2), bush3: dry(images.bush3), bush4: dry(images.bush4),
    sandRipples: [ripple(28, 0, 1.6), ripple(36, 1.7, 1.2), ripple(40, 3.1, 2), ripple(32, 4.4, 1.4)],
    terrain: withSand(images.terrain),
    wet: withSand(images.wet, 'brightness(.86) saturate(1.1)'),
    moss: sandstone(images.moss),
    grass: sandPatch(),
    beachSoft: tile('none', .5),
    sandShade: tile('brightness(.88) saturate(1.15) hue-rotate(-6deg)'),
  };
}
