// Serve just the offline viewer from the generated output directory.
const http=require('node:http'), fs=require('node:fs'), path=require('node:path')
const port=Number(process.env.PORT||3285)
const file=path.resolve(__dirname,'../../output/Scene_5_Lagoon/Scene_5.html')
if(!fs.existsSync(file))throw Error('Run node build.cjs first')
http.createServer((req,res)=>{
 const name=req.url.split('?')[0]
 if(name==='/favicon.ico'){res.writeHead(204);res.end();return}
 if(!['GET','HEAD'].includes(req.method)||!['/','/Scene_5.html'].includes(name)){
  res.writeHead(404);res.end();return
 }
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':fs.statSync(file).size})
 if(req.method==='HEAD')res.end()
 else fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/Scene_5.html#free'))
