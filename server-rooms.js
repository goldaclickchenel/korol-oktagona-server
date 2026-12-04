// Комнаты + реле для онлайн-боя (работает через твой сервер, без прямого P2P, поэтому проходит через любые сети).
// В server.js должна быть строка:  if(require('./server-rooms')(q,r))return;   (она уже есть)
const crypto=require('crypto');
const rooms=new Map(),TTL=600000,GUID='258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const sweep=()=>{const n=Date.now();for(const[k,v]of rooms)if(n-v.t>TTL&&!v.h){rooms.delete(k)}};
const send=(r,c,o)=>{r.statusCode=c;r.setHeader('Content-Type','application/json');r.end(JSON.stringify(o))};
const body=(q,cb)=>{let b='';q.on('data',d=>{b+=d;if(b.length>40000)q.destroy()});q.on('end',()=>{try{cb(JSON.parse(b||'{}'))}catch(e){cb(null)}})};
function frame(b){if(b.length<2)return null;const op=b[0]&15,m=b[1]&128;let l=b[1]&127,o=2;
 if(l==126){if(b.length<4)return null;l=b.readUInt16BE(2);o=4}else if(l==127){if(b.length<10)return null;l=Number(b.readBigUInt64BE(2));o=10}
 const mo=m?4:0;if(b.length<o+mo+l)return null;const mk=b.slice(o,o+mo),d=Buffer.from(b.slice(o+mo,o+mo+l));if(m)for(let i=0;i<l;i++)d[i]^=mk[i&3];return{op,data:d,n:o+mo+l}}
function enc(d,op){const l=d.length;let h;if(l<126)h=Buffer.from([128|op,l]);else if(l<65536)h=Buffer.from([128|op,126,l>>8,l&255]);else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(l),2)}return Buffer.concat([h,d])}
function onUpgrade(q,sock){
 const u=new URL(q.url,'http://x');if(u.pathname!='/ws'||!q.headers['sec-websocket-key']){sock.destroy();return}
 const id=u.searchParams.get('room'),role=u.searchParams.get('role')=='guest'?'guest':'host',v=rooms.get(id);
 if(!v||(role=='host'&&v.h)||(role=='guest'&&(v.g||!v.h))){sock.destroy();return}
 sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(q.headers['sec-websocket-key']+GUID).digest('base64')+'\r\n\r\n');
 sock.setNoDelay(true);v[role=='host'?'h':'g']=sock;if(role=='guest')v.answer='ws';v.t=Date.now();
 const other=()=>role=='host'?v.g:v.h;let buf=Buffer.alloc(0),closed=false;
 const end=()=>{if(closed)return;closed=true;const o=other();rooms.delete(id);try{o&&o.end()}catch(e){}try{sock.destroy()}catch(e){}};
 sock.on('data',d=>{buf=Buffer.concat([buf,d]);if(buf.length>200000)return end();
  for(;;){const f=frame(buf);if(!f)break;buf=buf.slice(f.n);
   if(f.op==8){end();return}if(f.op==9){sock.write(enc(f.data,10));continue}
   if(f.op==1||f.op==2){const o=other();if(o&&!o.destroyed)o.write(enc(f.data,f.op))}v.t=Date.now()}});
 sock.on('close',end);sock.on('error',end)}
let attached=false;
module.exports=function(q,r){
 if(!attached&&q.socket&&q.socket.server){attached=true;q.socket.server.on('upgrade',onUpgrade)}
 const u=new URL(q.url,'http://x'),p=u.pathname,id=u.searchParams.get('id');
 if(p!='/api/rooms'&&!p.startsWith('/api/room/'))return false;
 sweep();
 if(p=='/api/rooms'&&q.method=='GET'){send(r,200,{rooms:[...rooms.entries()].filter(([,v])=>!v.answer).map(([k,v])=>({id:k,name:v.name,style:v.style,rounds:v.rounds}))});return true}
 if(p=='/api/room/get'&&q.method=='GET'){const v=rooms.get(id);send(r,200,v&&!v.answer?{offer:v.offer}:{});return true}
 if(p=='/api/room/answer'&&q.method=='GET'){const v=rooms.get(id);send(r,200,{answer:v?v.answer:null});return true}
 if(q.method=='POST'){body(q,b=>{
  if(!b)return send(r,400,{});
  if(p=='/api/room/create'){if(typeof b.offer!='string'||b.offer.length>20000)return send(r,400,{});
   for(const[k,v]of rooms)if(v.pid===b.pid){try{v.h&&v.h.destroy()}catch(e){}rooms.delete(k)}
   const k=Math.random().toString(36).slice(2,8);rooms.set(k,{pid:String(b.pid||'').slice(0,20),name:String(b.name||'Боец').replace(/[<>]/g,'').slice(0,24),style:String(b.style||'').replace(/[<>]/g,'').slice(0,20),rounds:b.rounds|0,offer:b.offer,answer:null,t:Date.now(),h:null,g:null});return send(r,200,{id:k})}
  if(p=='/api/room/answer'){const v=rooms.get(b.id);if(!v||v.answer||typeof b.answer!='string'||b.answer.length>20000)return send(r,400,{});v.answer=b.answer;return send(r,200,{ok:1})}
  if(p=='/api/room/close'){const v=rooms.get(b.id);if(v){try{v.h&&v.h.destroy();v.g&&v.g.destroy()}catch(e){}rooms.delete(b.id)}return send(r,200,{ok:1})}
  send(r,404,{})});return true}
 return false};
