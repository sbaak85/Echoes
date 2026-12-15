const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method)||!['/','/Scene_3.html','/Starfruit.html'].includes(req.url)){res.writeHead(404);res.end();return}
 const page=path.join(__dirname,req.url==='/Starfruit.html'?'Starfruit.html':'Scene_3.html')
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':fs.statSync(page).size})
 if(req.method==='HEAD')res.end()
 else fs.createReadStream(page).pipe(res)
}).listen(3183,'127.0.0.1',()=>console.log('http://127.0.0.1:3183/Scene_3.html'))

