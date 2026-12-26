const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const file=path.resolve(__dirname,'../../../output/Sanctum_Cavern/Sanctum.html')
const port=Number(process.env.PORT||3386)
if(!fs.existsSync(file))throw Error('Build the viewer first')
http.createServer((req,res)=>{
  if(req.url==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(!['GET','HEAD'].includes(req.method)||!['/','/Sanctum.html'].includes(req.url.split('?')[0])){
    res.writeHead(404);res.end();return
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':fs.statSync(file).size})
  if(req.method==='HEAD')res.end()
  else fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/Sanctum.html#free'))
