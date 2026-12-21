import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const read = name => readFileSync(name,'utf8')
const manifest = JSON.parse(read('src/manifest.json'))
const generated = new Map()
const surveys = JSON.parse(read('src/quests/surveys.json'))
// Reserve the same dry approach in each terrain generator, even off mission.
const reserves = surveys.map(q=>[q[4],q[5],Math.ceil(Math.max(150,
  Math.hypot(q[9].x-q[4],q[9].z-q[5])+30,
  ...q[11].map(([x,,z])=>Math.hypot(x-q[4],z-q[5])+20)))])
generated.set('@reserves','const riverReserves='+JSON.stringify(reserves)+';\n')
function source(name) {
  if (generated.has(name)) return generated.get(name)
  const filename = 'src/'+name+'.js'
  const code = read(filename)
  new Script(code,{filename})
  return code
}
for (const key of ['terrain','scenery']) {
  const code = manifest[key].map(source).join('')
  new Script(code,{filename:key+' worker'})
  const id = key==='terrain' ? 'WORKER_CODE' : 'SCENERY_CODE'
  generated.set('@'+key,'const '+id+'='+JSON.stringify(code)+';\n')
}
generated.set('@surveys','const surveys='+JSON.stringify(surveys)+';\n')
// Preserve hoisting and a private game scope, including when opened from disk.
const game = source('platform')+'(function(){\n'+manifest.main.map(source).join('')+'})();\n'
new Script(game,{filename:'dist/game.js'})
const page = read('index.html')
const offline = page.replace(/<link rel="stylesheet" href="(styles\/[^"]+)">/g,(_,path)=>{
  const css=read(path).replace(/url\(\.\.\/(assets\/[^)]+)\)/g,(_,file)=>{
    const type=file.endsWith('.woff')?'font/woff':'image/webp'
    return 'url(data:'+type+';base64,'+readFileSync(file).toString('base64')+')'
  })
  return '<style>'+css+'</style>'
}).replace(/<script src="([^"]+)"><\/script>/g,(_,path)=>{
  const js=path==='dist/game.js'?game:read(path)
  new Script(js,{filename:path})
  if (/<\/script/i.test(js)) throw Error('Unsafe inline script in '+path)
  return '<script>'+js+'</script>'
})
if (!offline.includes(game) || offline.includes('src="ui/') || offline.includes('../assets/')) throw Error('Incomplete page')
if(process.argv.includes('--check')){
  if(read('dist/game.js')!==game) throw Error('Outdated bundle. Run node tools/build.mjs')
} else {
  mkdirSync('dist',{recursive:true})
  writeFileSync('dist/game.js',game)
}
if(process.argv.includes('--standalone')) writeFileSync('dist/Sunward.html',offline)
console.log('Validated game, terrain and scenery workers, assets and '+surveys.length+' survey stops.')
