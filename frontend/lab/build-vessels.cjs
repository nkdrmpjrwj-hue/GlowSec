'use strict'
// Reuse exactly the Three.js / esbuild versions pinned for the osmosis lab.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
const deps=path.dirname(path.dirname(require.resolve('esbuild/package.json')))
const license=fs.readFileSync(path.join(deps,'three/LICENSE'),'utf8')
const out=esbuild.buildSync({
  absWorkingDir:__dirname,entryPoints:['vessels.js'],nodePaths:[deps],bundle:true,
  minify:true,target:'es2020',write:false,legalComments:'none',banner:{js:'/*! '+license+' */'}
}).outputFiles[0].text
fs.writeFileSync(path.resolve(__dirname,'../public/assets/vessels.js'),out)
console.log('Built assets/vessels.js · '+Buffer.byteLength(out)+' bytes')
