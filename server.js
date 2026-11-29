// node server.js  (без зависимостей), порт 8787. Данные: db.json
const http=require('http'),fs=require('fs');let db={champs:{},stats:{}};try{db=JSON.parse(fs.readFileSync(process.env.DB||'db.json'))}catch(e){}
const save=()=>fs.writeFileSync(process.env.DB||'db.json',JSON.stringify(db));
http.createServer((q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','Content-Type');r.setHeader('Content-Type','application/json');
 if(q.method=='OPTIONS')return r.end('{}');
 if(q.url=='/api/top'){const board=Object.entries(db.stats).map(([pid,s])=>({...s,champ:Object.values(db.champs).some(c=>c.pid==pid)})).sort((a,b)=>b.best-a.best).slice(0,20);return r.end(JSON.stringify({champs:db.champs,board}))}
 if(q.url=='/api/result'&&q.method=='POST'){let b='';q.on('data',d=>b+=d.slice?d:'');q.on('end',()=>{try{const m=JSON.parse(b),c=db.champs[m.cls];
  const st=db.stats[m.pid]||(db.stats[m.pid]={name:String(m.name).slice(0,24),best:0,titles:0});
  if(m.won&&(!c||c.pid==m.champ)){ if(c&&c.pid!=m.pid){db.champs[m.cls]={pid:m.pid,name:st.name,defs:0,fighter:m.fighter};st.titles++} else if(!c){db.champs[m.cls]={pid:m.pid,name:st.name,defs:0,fighter:m.fighter};st.titles++}}
  else if(c&&c.pid==m.champ){c.defs++;const cs=db.stats[c.pid];if(cs)cs.best=Math.max(cs.best,c.defs)}
  save();r.end('{"ok":1}')}catch(e){r.statusCode=400;r.end('{}')}});return}
 r.statusCode=404;r.end('{}')}).listen(process.env.PORT||8787,()=>console.log('server up'));
