// Сервер «Король октагона»: рейтинг и защиты пояса. Без зависимостей (Node 18+).
// База: Upstash Redis по REST. Если переменные не заданы — работает с файлом db.json.
const http=require('http'),fs=require('fs');
const URL_=process.env.UPSTASH_REDIS_REST_URL,TOK=process.env.UPSTASH_REDIS_REST_TOKEN,KEY='korol:db',FILE=process.env.DB||'db.json';
let db={champs:{},stats:{}};
async function redis(cmd){const r=await fetch(URL_,{method:'POST',headers:{Authorization:'Bearer '+TOK},body:JSON.stringify(cmd)});const j=await r.json();if(j.error)throw new Error(j.error);return j.result}
async function load(){try{if(URL_&&TOK){const v=await redis(['GET',KEY]);if(v)db=JSON.parse(v);console.log('база: Upstash')}else{db=JSON.parse(fs.readFileSync(FILE));console.log('база: файл')}}catch(e){console.log('старт с пустой базой',e.message)}
 db.champs=db.champs||{};db.stats=db.stats||{}}
let timer=null;
function save(){if(timer)return;timer=setTimeout(async()=>{timer=null;const v=JSON.stringify(db);try{if(URL_&&TOK)await redis(['SET',KEY,v]);else fs.writeFileSync(FILE,v)}catch(e){console.log('ошибка записи',e.message)}},300)}
const clean=s=>String(s||'').replace(/[<>]/g,'').slice(0,24)||'Боец';
http.createServer((q,r)=>{r.setHeader('Access-Control-Allow-Origin','*');r.setHeader('Access-Control-Allow-Headers','Content-Type');r.setHeader('Content-Type','application/json');
 if(q.method=='OPTIONS')return r.end('{}');
 if(require('./server-rooms')(q,r))return;
 if(q.url=='/health')return r.end('ok');
 if(q.url=='/api/top'){const board=Object.entries(db.stats).map(([pid,s])=>({...s,champ:Object.values(db.champs).some(c=>c.pid==pid)})).sort((a,b)=>b.best-a.best||b.titles-a.titles).slice(0,20);return r.end(JSON.stringify({champs:db.champs,board}))}
 if(q.url=='/api/result'&&q.method=='POST'){let b='';q.on('data',d=>{b+=d;if(b.length>200000)q.destroy()});q.on('end',()=>{try{const m=JSON.parse(b),pid=String(m.pid||'').slice(0,40);if(!pid)throw 0;const c=db.champs[m.cls];
  const st=db.stats[pid]||(db.stats[pid]={name:clean(m.name),best:0,titles:0});st.name=clean(m.name);
  if(m.won&&(!c||c.pid==m.champ)){if(!c||c.pid!=pid){db.champs[m.cls]={pid,name:st.name,defs:0,fighter:m.fighter};st.titles++}}
  else if(!m.won&&c&&c.pid==m.champ&&c.pid!=pid){c.defs++;const cs=db.stats[c.pid];if(cs)cs.best=Math.max(cs.best,c.defs)}
  save();r.end('{"ok":1}')}catch(e){r.statusCode=400;r.end('{}')}});return}
 r.statusCode=404;r.end('{}')}).listen(process.env.PORT||8787,()=>console.log('server up'));
load();
