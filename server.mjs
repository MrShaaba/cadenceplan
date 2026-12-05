import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {evaluate} from './engine.mjs';
const root=fileURLToPath(new URL('./public/',import.meta.url));
export function createServer(){return http.createServer(async(req,res)=>{
 const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
 try{
 if(req.method==='POST'&&req.url==='/api/evaluate'){
 let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>1000000){reply(413,{error:'Input exceeds 1 MB'});return;}chunks.push(chunk);}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{reply(400,{error:'Enter valid JSON'});return;}
 try{reply(200,evaluate(data));}catch(e){reply(422,{error:e.message});}return;
 }
 if(req.method==='GET'&&req.url==='/api/health'){reply(200,{status:'ok',project:'cadenceplan'});return;}
 const files={'/':'index.html','/app.js':'app.js','/style.css':'style.css','/examples.json':'examples.json'};
 const f=files[req.url];if(req.method!=='GET'||!f){reply(404,{error:'Not found'});return;}
 const data=await readFile(root+f);res.writeHead(200,{'Content-Type':f.endsWith('html')?'text/html; charset=utf-8':f.endsWith('css')?'text/css':f.endsWith('js')?'text/javascript':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);
 }catch(e){if(!res.headersSent)reply(500,{error:'Request could not be completed'});else res.end();}
 });}
if(process.argv[1]===fileURLToPath(import.meta.url))createServer().listen(Number(process.env.PORT||4416),'127.0.0.1',()=>console.log('CadencePlan http://localhost:'+ (process.env.PORT||4416)));
