// Комнаты для онлайн-боя. Подключение: в server.js после строки с OPTIONS добавить
//   if(require('./server-rooms')(q,r))return;
const rooms=new Map(),TTL=600000;
const sweep=()=>{const n=Date.now();for(const[k,v]of rooms)if(n-v.t>TTL)rooms.delete(k)};
const send=(r,c,o)=>{r.statusCode=c;r.setHeader('Content-Type','application/json');r.end(JSON.stringify(o))};
const body=(q,cb)=>{let b='';q.on('data',d=>{b+=d;if(b.length>40000)q.destroy()});q.on('end',()=>{try{cb(JSON.parse(b||'{}'))}catch(e){cb(null)}})};
module.exports=function(q,r){
 const u=new URL(q.url,'http://x'),p=u.pathname,id=u.searchParams.get('id');
 if(p!='/api/rooms'&&!p.startsWith('/api/room/'))return false;
 sweep();
 if(p=='/api/rooms'&&q.method=='GET'){send(r,200,{rooms:[...rooms.entries()].filter(([,v])=>!v.answer).map(([k,v])=>({id:k,name:v.name,style:v.style,rounds:v.rounds}))});return true}
 if(p=='/api/room/get'&&q.method=='GET'){const v=rooms.get(id);send(r,200,v&&!v.answer?{offer:v.offer}:{});return true}
 if(p=='/api/room/answer'&&q.method=='GET'){const v=rooms.get(id);send(r,200,{answer:v?v.answer:null});return true}
 if(q.method=='POST'){body(q,b=>{
  if(!b)return send(r,400,{});
  if(p=='/api/room/create'){if(typeof b.offer!='string'||b.offer.length>20000)return send(r,400,{});
   for(const[k,v]of rooms)if(v.pid===b.pid)rooms.delete(k);
   const k=Math.random().toString(36).slice(2,8);rooms.set(k,{pid:String(b.pid||'').slice(0,20),name:String(b.name||'Боец').replace(/[<>]/g,'').slice(0,24),style:String(b.style||'').replace(/[<>]/g,'').slice(0,20),rounds:b.rounds|0,offer:b.offer,answer:null,t:Date.now()});return send(r,200,{id:k})}
  if(p=='/api/room/answer'){const v=rooms.get(b.id);if(!v||v.answer||typeof b.answer!='string'||b.answer.length>20000)return send(r,400,{});v.answer=b.answer;return send(r,200,{ok:1})}
  if(p=='/api/room/close'){rooms.delete(b.id);return send(r,200,{ok:1})}
  send(r,404,{})});return true}
 return false};
