/* Desert world preview. Loaded by previews/desert.html right before src/main.js.
   Reuses every game system; only swaps sprites, thins the map and isolates the save. */
(() => {
  // Separate save: the preview never reads or writes the real game's progress.
  const prefix = 'cripta.preview.desert:';
  for (const method of ['getItem', 'setItem', 'removeItem']) {
    const original = Storage.prototype[method];
    Storage.prototype[method] = function (key, ...rest) {
      return original.call(this, typeof key === 'string' && key.startsWith('cripta.') ? prefix + key : key, ...rest);
    };
  }
  // Skip the forced level-5 boss and the burning test house from main.js; keep the building supplies.
  for (const key of ['cripta.local.boss-test.level5.2026-11-23.v2', 'cripta.local.raid-repair-test.2026-11-29.v1'])
    if (!localStorage.getItem(key)) localStorage.setItem(key, 'done');
})();

const desertPreview = (() => {
  const classic = 'assets/tiny-swords-classic/';
  const load = src => new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
  const canvas = (width, height) => Object.assign(document.createElement('canvas'), {width, height});

  // Same 4x4 layout as the game's grass atlas: 3x3 nine-slice, single column and single row.
  function withSand(atlas, sand, filter = 'none') {
    const out = canvas(atlas.width, atlas.height), ctx = out.getContext('2d');
    ctx.drawImage(atlas, 0, 0);
    ctx.clearRect(0, 0, 256, 256);
    ctx.filter = filter;
    ctx.drawImage(sand, 320, 0, 256, 256, 0, 0, 256, 256);
    return out;
  }
  // Elevation: sandstone cliffs and ramps, with sand on top of every plateau.
  function sandstone(atlas, sand) {
    const out = canvas(atlas.width, atlas.height), ctx = out.getContext('2d');
    ctx.filter = 'sepia(.8) saturate(1.35) hue-rotate(-12deg) brightness(1.02)';
    ctx.drawImage(atlas, 0, 0);
    ctx.filter = 'none';
    ctx.clearRect(320, 0, 256, 256);
    ctx.drawImage(sand, 320, 0, 256, 256, 320, 0, 256, 256);
    return out;
  }
  function sandPatch(sand) {
    const out = canvas(256, 256), ctx = out.getContext('2d');
    ctx.filter = 'brightness(1.07) saturate(.85)';
    ctx.drawImage(sand, 384, 64, 64, 64, 64, 64, 64, 64);
    return out;
  }
  // Ground decoration in the 8-frame, 128 px bush layout; a 64 px item sits centered on its tile.
  function decoration(item, filter = 'none') {
    const out = canvas(1024, 128), ctx = out.getContext('2d');
    ctx.filter = filter;
    for (let frame = 0; frame < 8; frame++) ctx.drawImage(item, frame * 128 + 32, 48, 64, 64);
    return out;
  }

  // Pixel-art cactus at native scale, anchored where the game expects each tree variant's trunk.
  const palette = {outline: [31, 52, 56], dark: [44, 112, 72], mid: [72, 160, 88], light: [128, 204, 108], spine: [242, 230, 176], flower: [236, 112, 140], cut: [176, 214, 132]};
  function paint(width, height, shapes, {stump = false} = {}) {
    const out = canvas(width, height), ctx = out.getContext('2d'), image = ctx.createImageData(width, height), px = image.data;
    const owner = (x, y) => shapes.find(s => s.inside(x + .5, y + .5));
    const set = (x, y, [r, g, b], a = 255) => { const i = (y * width + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; };
    const foot = Math.max(...shapes.map(s => s.bottom));
    // Soft ground shadow, as the trees have.
    for (let y = foot - 5; y <= foot + 5; y++) for (let x = 0; x < width; x++)
      if (((x - 72) / 26) ** 2 + ((y - foot) / 6) ** 2 < 1) set(x, y, [0, 0, 0], 46);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const shape = owner(x, y);
      if (!shape) {
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => owner(x + dx, y + dy))) set(x, y, palette.outline);
        continue;
      }
      const nx = (x + .5 - shape.cx) / shape.r;
      let color = nx < -.45 ? palette.light : nx > .45 ? palette.dark : palette.mid;
      if (Math.abs(Math.abs(nx) - .2) < .08 && !shape.round) color = palette.dark;   // ribs
      if (stump && y < shape.top + 4) color = palette.cut;                             // cut face
      if (!stump && (x * 7 + y * 13) % 41 === 0) color = palette.spine;                // spines
      set(x, y, color);
    }
    for (const shape of shapes) if (shape.flower && !stump)
      for (const [dx, dy] of [[0, -2], [-1, -1], [0, -1], [1, -1], [0, 0]]) set(Math.round(shape.cx) + dx, shape.top + dy, palette.flower);
    ctx.putImageData(image, 0, 0);
    return out;
  }
  const column = (cx, top, bottom, r) => ({cx, top, bottom, r,
    inside: (x, y) => Math.abs(x - cx) <= r && y <= bottom && (y >= top + r || (x - cx) ** 2 + (y - top - r) ** 2 <= r * r)});
  const bar = (left, right, top, bottom, cx, r) => ({cx, top, bottom, r, inside: (x, y) => x >= left && x <= right && y >= top && y <= bottom});
  const barrel = (cx, cy, rx, ry) => ({cx, top: cy - ry, bottom: cy + ry, r: rx, round: true, flower: true,
    inside: (x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1});
  // Variants 1-2 stand on y=171 (tall trees); variants 3-4 on y=157.
  const cacti = {
    1: [column(72, 76, 171, 11), bar(50, 72, 124, 133, 60, 9), column(50, 98, 133, 8), bar(72, 94, 112, 121, 84, 9), column(94, 86, 121, 8)],
    2: [column(72, 88, 171, 11), bar(72, 92, 126, 135, 82, 9), column(92, 104, 135, 8)],
    3: [Object.assign(barrel(72, 139, 17, 18))],
    4: [column(72, 104, 157, 9), bar(54, 72, 132, 140, 63, 8), column(55, 114, 140, 7)],
  };
  const stumps = {1: [column(72, 151, 171, 11)], 2: [column(72, 151, 171, 11)], 3: [barrel(72, 151, 15, 7)], 4: [column(72, 140, 157, 9)]};
  function cactusSheet(variant) {
    const frame = paint(144, 192, cacti[variant]), out = canvas(144 * 8, 192), ctx = out.getContext('2d');
    for (let i = 0; i < 8; i++) ctx.drawImage(frame, i * 144, 0);
    return out;
  }

  async function dress(images) {
    const [sand, deco04, deco07, deco08, deco14] = await Promise.all([
      load(classic + 'Terrain/Ground/Tilemap_Flat.png'),
      ...['04', '07', '08', '14'].map(id => load(classic + 'Decorations/' + id + '.png')),
    ]);
    if (sand) {
      images.terrain = withSand(images.terrain, sand);
      images.wet = withSand(images.wet, sand, 'brightness(.86) saturate(1.1)');
      images.moss = sandstone(images.moss, sand);
      images.grass = sandPatch(sand);
    }
    const dry = 'sepia(.9) saturate(1.4) hue-rotate(-14deg) brightness(.92)';
    const ground = {1: [deco07, dry], 2: [deco04], 3: [deco14], 4: [deco08, dry]};
    for (const [variant, [item, filter]] of Object.entries(ground)) if (item) images['bush' + variant] = decoration(item, filter);
    for (let variant = 1; variant <= 4; variant++) {
      images['tree' + variant] = cactusSheet(variant);
      images['stump' + variant] = paint(144, 192, stumps[variant], {stump: true});
    }
    // Player classes in yellow; residents and raid allies keep their own building colors.
    await Promise.all(Object.entries(images).map(async ([key, image]) => {
      if (key.startsWith('npc') || key.startsWith('raid') || !/\/Units\/(Black|Blue)%20Units\//.test(image.src || '')) return;
      const yellow = await load(image.src.replace(/(Black|Blue)%20Units/, 'Yellow%20Units'));
      if (yellow) images[key] = yellow;
    }));
    return images;
  }

  // Few water pools, sparser cacti and ground clutter; terrain and spawns are unchanged.
  function desertify(map) {
    const size = map.land.length, seen = new Set(), pools = [];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      if (!map.pools[y][x] || seen.has(y * size + x)) continue;
      const cells = [], queue = [[x, y]];
      seen.add(y * size + x);
      while (queue.length) {
        const [cx, cy] = queue.pop(); cells.push([cx, cy]);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy, key = ny * size + nx;
          if (map.pools[ny]?.[nx] && !seen.has(key)) { seen.add(key); queue.push([nx, ny]); }
        }
      }
      pools.push(cells);
    }
    const every = Math.max(1, Math.ceil(pools.length / 4));
    pools.forEach((cells, index) => {
      if (index % every === 0) return;
      for (const [x, y] of cells) { map.pools[y][x] = false; map.surface[y][x] = true; }
    });
    map.decorations = map.decorations.filter(item =>
      item.kind === 'tree' ? (item.x * 7 + item.y * 3) % 3 !== 0 :
      item.kind === 'bush' ? (item.x + item.y) % 2 === 0 : true);
    map.desert = true;
    return map;
  }

  return {dress, desertify};
})();

{
  const baseLoadImages = loadImages;
  loadImages = async function () { return desertPreview.dress(await baseLoadImages()); };
  const {generate, generateHome} = MapGenerator;
  MapGenerator.generate = (...args) => desertPreview.desertify(generate(...args));
  MapGenerator.generateHome = (...args) => desertPreview.desertify(generateHome(...args));
  const label = Object.assign(document.createElement('div'), {textContent: 'Prévia · Deserto'});
  label.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:30;padding:4px 10px;border-radius:6px;background:#3b2a1acc;color:#ffe7a8;font:bold 14px Georgia,serif;pointer-events:none';
  document.body.append(label);
}
