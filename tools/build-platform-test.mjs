import assert from 'node:assert/strict'
import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

// Exercise a Windows-style checkout even when the test runs on Linux.
const root=mkdtempSync(join(tmpdir(),'sunward-build-'))
const lf=s=>s.replace(/\r\n/g,'\n')
function windowsSources(dir){
  for(const entry of readdirSync(dir,{withFileTypes:true})){
    const path=join(dir,entry.name)
    if(entry.isDirectory())windowsSources(path)
    else if(/\.(?:js|mjs|json|html|css)$/.test(path))
      writeFileSync(path,lf(readFileSync(path,'utf8')).replace(/\n/g,'\r\n'))
  }
}
function build(...flags){
  execFileSync(process.execPath,['tools/build.mjs',...flags],{cwd:root,stdio:'pipe'})
}
try {
  for(const path of ['src','tools','assets','ui','styles','index.html'])
    cpSync(path,join(root,path),{recursive:true})
  windowsSources(root)
  const expected=lf(readFileSync('dist/game.js','utf8'))
  build()
  const bundle=join(root,'dist/game.js')
  assert.equal(readFileSync(bundle,'utf8'),expected,'CRLF inputs must generate the same bundle')
  writeFileSync(bundle,expected.replace(/\n/g,'\r\n'))
  build('--check')
  const before=readFileSync(bundle)
  build('--dev-tools')
  assert.deepEqual(readFileSync(bundle),before,'Opening the dev build must not rewrite game.js')
  assert.match(readFileSync(join(root,'dist/Sunward-Dev.html'),'utf8'),/devYardWarp/)
  build('--standalone','--dev-tools')
  assert.equal(readFileSync(bundle,'utf8'),expected)
}finally{
  rmSync(root,{recursive:true,force:true})
}
console.log('Windows line endings and local-only developer build passed.')
