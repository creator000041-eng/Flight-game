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
// Git may check files out with CRLF on Windows. Normalize before serializing
// workers: otherwise escaped CRLFs become actual changes in the player bundle.
const read = name => readFileSync(name,'utf8').replace(/\r\n/g,'\n')
const devOnly = process.argv.includes('--dev-tools') &&
  !process.argv.includes('--standalone') && !process.argv.includes('--import-models')
const manifest = JSON.parse(read('src/manifest.json'))
const generated = new Map()
function source(name) {
  if (generated.has(name)) return generated.get(name)
  const filename = 'src/'+name+'.js'
  const code = read(filename)
  new Script(code,{filename})
  return code
}
for (const key of ['terrain','scenery','seams']) {
  const code = manifest[key].map(source).join('')
  new Script(code,{filename:key+' worker'})
  const id = key==='terrain' ? 'WORKER_CODE' : key==='scenery' ? 'SCENERY_CODE' : 'SEAM_CODE'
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
  // Open-Dev.cmd only needs its ignored, self-contained HTML. Never rewrite the
  // checked-in release bundle just to open the developer version.
  if(!devOnly)writeFileSync('dist/game.js',game)
}
if(process.argv.includes('--standalone')) writeFileSync('dist/Sunward.html',offline)
if(process.argv.includes('--dev-tools')){
  // The local developer build is explicitly separate. No dev code, warp,
  // menu, or save namespace is added to the normal player bundle or page.
  const dev=read('tools/dev-asset-yard.js')+'\n'+read('tools/dev-visual-review.js')
  const hook='drawStations(camera);drawWildlife(t,cf,cr,cu,w/h);'
  const frame=source('core/frame')
  const reviewHook='flightDisplay(t);aimAt(',poseHook='let dt=Math.min(realDt,.075);last=t;';
  if(frame.split(hook).length!==2||frame.split(reviewHook).length!==2||frame.split(poseHook).length!==2)throw Error('Developer render hooks need updating')
  const devGame=source('platform')+'(function(){\n'+manifest.main.map(name=>name==='core/frame'?frame.replace(hook,'drawStations(camera);drawDevAssetYard(camera,cf,cr,cu,w/h);drawWildlife(t,cf,cr,cu,w/h);').replace(poseHook,poseHook+'devReviewPose();').replace(reviewHook,'devReviewFrame(t,w,h,scale,frameGround,targetFps);'+reviewHook):source(name)).join('')+'\n'+dev+'\n})();\n'
  // Every storage read/write in both the game and separate UI scripts
  // uses a developer-only prefix, even when served from the same origin.
  const storage=`const sunwardDevStorage={getItem(k){return window.localStorage.getItem('sunward.dev.'+k)},setItem(k,v){window.localStorage.setItem('sunward.dev.'+k,v)},removeItem(k){window.localStorage.removeItem('sunward.dev.'+k)}};`
  const devPage=offline.replace(game,()=>devGame).replace(/<script>([\s\S]*?)<\/script>/g,(_,code)=>{
    const isolated=code.replace(/\blocalStorage\b/g,'sunwardDevStorage')
    new Script(isolated,{filename:'dist/Sunward-Dev.html'})
    return '<script>'+isolated+'</script>'
  }).replace('</head>','<script>'+storage+'</script></head>').replace('<title>Sunward — Flight Explorer</title>','<title>Sunward — Developer Asset Yard</title>')
  if(!devPage.includes('devYardWarp')||!devPage.includes('sunward.dev.'))throw Error('Incomplete developer build')
  writeFileSync('dist/Sunward-Dev.html',devPage)
}
console.log('Validated game, terrain, scenery and seam workers, assets and campaign scripts.')
