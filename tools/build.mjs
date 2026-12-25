import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {Script} from 'node:vm'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
// Normal builds remain dependency-free and use the checked-in compiled assets.
if(process.argv.includes('--import-models')){
  if(process.argv.includes('--check'))throw Error('Use --import-models to regenerate, not with --check')
  const result=spawnSync(process.env.SUNWARD_PYTHON||(process.platform==='win32'?'python':'python3'),['tools/art/import-models.py'],{stdio:'inherit'})
  if(result.error||result.status!==0)throw Error('Model import failed. Install Python, Pillow and NumPy and check the importer output.')
}
const read = name => readFileSync(name,'utf8')
const manifest = JSON.parse(read('src/manifest.json'))
const generated = new Map()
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
// Embed the compressed bank once for Pages and offline play.
generated.set('@sound',"const fieldBank='"+readFileSync('assets/field.mp3').toString('base64')+"';\n")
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
console.log('Validated game, terrain and scenery workers, assets and campaign scripts.')
