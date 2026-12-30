'use strict'
// Compile a self-contained signed-in lab; the server only exposes the output.
const fs=require('node:fs'),path=require('node:path'),esbuild=require('esbuild')
process.chdir(__dirname)
const root=path.resolve('../public')
const read=file=>fs.readFileSync(file,'utf8')
const deps=path.resolve(path.dirname(require.resolve('esbuild/package.json')),'..')
const source=esbuild.buildSync({entryPoints:['lab.js'],nodePaths:[deps],write:false,minify:true,bundle:true,target:'es2020',legalComments:'none'}).outputFiles[0].text
const css=['lab','diagram','practice'].map(name=>read(name+'.css')).join('\n')
const licenses=[path.join(deps,'three/LICENSE'),root+'/assets/dm-sans-OFL.txt',root+'/assets/Lucide-LICENSE.txt']
const built=read('template.html')
 .replace(/ICON\(([\w-]+),(\d+)\)/g,(_,name,size)=>read(path.join(deps,'lucide-static/icons',name+'.svg')).replace('width="24"','width="'+size+'" aria-hidden="true"').replace('height="24"','height="'+size+'"'))
 .replace('/*STYLE*/',()=>css)
 .replace('/*SCRIPT*/',()=>source.replace(/<\/script/ig,'<\\/script'))
 .replace('</body>',()=>'\n<!--\n'+licenses.map(f=>read(f).replaceAll('--','—')).join('\n')+'\n-->\n</body>')
fs.writeFileSync(root+'/osmosis-3d.html',built)
console.log('Built public/osmosis-3d.html · '+Buffer.byteLength(built)+' bytes')
