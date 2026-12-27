import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=p=>fs.readFileSync(p,'utf8')
const encoded=read('src/render/terrain-materials-data.js').match(/"([A-Za-z0-9+/=]+)"/)?.[1]
assert.ok(encoded)
const png=Buffer.from(encoded,'base64')
assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),256)
assert.equal(png[24],8);assert.equal(png[25],6)
assert.ok(png.length<220000,'compact terrain bank')
const manifest=JSON.parse(read('src/manifest.json'))
assert.ok(manifest.main.indexOf('render/terrain-materials-data')<manifest.main.indexOf('render/terrain-materials-texture'))
assert.ok(!manifest.terrain.includes('render/terrain-materials-texture'))
const shader=read('src/render/webgl.js'),loader=read('src/render/terrain-materials-texture.js')
assert.match(shader,/terrainMaterialsReady>\.5&&dot\(terrainWeights/)
assert.match(shader,/terrainPhotoProjection\(q,w,4\./)
assert.match(shader,/32\.,vec2/)
assert.match(shader,/256\.,vec2/)
assert.match(shader,/1024\.,vec2\(.19,.47\),dx,dy,65536\./)
assert.match(loader,/LINEAR_MIPMAP_LINEAR/)
assert.match(loader,/gl\.REPEAT/)
assert.match(loader,/data:image\/png;base64/)
console.log('Compact embedded terrain material bank, scale bands and offline texture path passed.')

const objects=read('src/render/object-materials-data.js').match(/"([A-Za-z0-9+/=]+)"/)?.[1]
assert.ok(objects);
const objectPNG=Buffer.from(objects,'base64');
assert.equal(objectPNG.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
assert.equal(objectPNG.readUInt32BE(16),256);assert.equal(objectPNG.readUInt32BE(20),256);assert.equal(objectPNG[25],6);
assert.ok(objectPNG.length<220000,'compact object bank');
assert.ok(manifest.main.indexOf('render/object-materials-data')<manifest.main.indexOf('render/object-materials-texture'));
assert.match(shader,/terrainVariedSample/);assert.match(shader,/objectPhotoSignal/);
assert.match(read('src/render/object-materials-texture.js'),/TEXTURE4/);
console.log('Object material bank and world-space variation present.');
