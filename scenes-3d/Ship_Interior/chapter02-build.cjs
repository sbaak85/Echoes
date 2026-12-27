// Bundles chapter 2 (src/chapter02.tsx and the 2D game's own modules it uses) for the ship's page, and copies
// the sounds, pictures and small games it needs next to it. Used by build.cjs.
const fs=require('node:fs'),path=require('node:path')
const root=path.join(__dirname,'..','..'),pub=path.join(root,'public')
const store=path.join(root,'node_modules','.pnpm'),esbuild=require(path.join(store,fs.readdirSync(store).filter(d=>/^esbuild@/.test(d)).sort().pop(),'node_modules','esbuild'))
// The page lies outside public/, so every address of a public file gets that folder in front.
const inPublic=s=>s.replace(/(["'`(])\.?\/(ui|audio|minigames|maps|effects)\//g,'$1./public/$2/')
function bundle(){
 const css=[]
 const local={name:'game-files',setup(b){
  b.onLoad({filter:/[\\/]app[\\/][^\\/]+\.tsx?$/},a=>({contents:inPublic(fs.readFileSync(a.path,'utf8')),loader:a.path.endsWith('x')?'tsx':'ts'}))
  b.onLoad({filter:/\.css$/},a=>{css.push(a.path);return {contents:'',loader:'js'}})
 }}
 return esbuild.build({entryPoints:[path.join(__dirname,'src','chapter02.tsx')],bundle:true,write:false,format:'iife',minify:true,target:'es2022',jsx:'automatic',resolveExtensions:['.ts','.tsx','.mjs','.js','.json'],   // as Vite does
  charset:'utf8',legalComments:'none',
  define:{'import.meta.env':'{"BASE_URL":"./public/"}','process.env.NODE_ENV':'"production"'},loader:{'.json':'json'},plugins:[local]}).then(r=>{
  const sheets=[...new Set([path.join(root,'app','globals.css'),path.join(root,'app','star-cards-tutorial.css'),path.join(root,'app','bus-card-puzzle.css'),path.join(root,'app','nav-terminal-minigame.css'),...css])]
  const text=sheets.map(f=>fs.readFileSync(f,'utf8')).join('\n').replace(/url\("\.\.\/public\//g,'url("./public/')
  // In a layer of its own: the page's own rules win over the game's.
  const style=esbuild.transformSync(inPublic(text),{loader:'css',minify:true,charset:'utf8'}).code
  return {code:r.outputFiles[0].text,css:'@layer game{'+style+'}'}
 })
}
/** Only what this chapter can ask for; files already there are left alone. */
function copyAssets(dest,{code,css}){
 const names=new Set(),all=code+css
 for(const m of all.matchAll(/(?:\.\/public\/)?((?:ui|audio)\/[^"'`()?\\]+\.(?:mp3|ogg|wav|svg|png|jpe?g|webp))/g))names.add(m[1])
 for(const m of all.matchAll(/["'`]([^"'`\\]+\.(?:png|jpe?g|webp|svg))["'`]/g))if(fs.existsSync(path.join(pub,'ui',m[1])))names.add('ui/'+m[1])
 const folder=d=>{for(const e of fs.readdirSync(path.join(pub,d),{withFileTypes:true}))if(e.isDirectory())folder(d+'/'+e.name);else names.add(d+'/'+e.name)}
 for(const d of ['minigames','ui/star-cards','ui/input','ui/dialogue'])if(fs.existsSync(path.join(pub,d)))folder(d)
 let bytes=0,count=0;const missing=[]
 for(const n of names){
  const from=path.join(pub,n),to=path.join(dest,'public',n);if(!fs.existsSync(from)){missing.push(n);continue}
  const a=fs.statSync(from);bytes+=a.size;count++
  if(fs.existsSync(to)){const b=fs.statSync(to);if(b.size===a.size&&b.mtimeMs>=a.mtimeMs)continue}
  fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to)
 }
 console.log('public:',count,'files',(bytes/1e6).toFixed(1)+' MB',missing.length?'missing '+missing.join(', '):'')
}
module.exports={bundle,copyAssets}
