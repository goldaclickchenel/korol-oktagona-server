// Подключи в сервере (Express, где уже есть /api/top):  require('./server-rooms')(app);
// app должен уметь читать JSON (app.use(express.json({limit:'64kb'}))) и иметь cors.
module.exports=function(app){const rooms=new Map(),TTL=600000;
 const sweep=()=>{const n=Date.now();for(const[k,v]of rooms)if(n-v.t>TTL)rooms.delete(k)};
 app.get('/api/rooms',(q,r)=>{sweep();r.json({rooms:[...rooms.entries()].filter(([,v])=>!v.answer).map(([id,v])=>({id,name:v.name,style:v.style,rounds:v.rounds}))})});
 app.post('/api/room/create',(q,r)=>{sweep();const b=q.body||{};if(typeof b.offer!='string'||b.offer.length>20000)return r.status(400).json({});
  for(const[k,v]of rooms)if(v.pid===b.pid)rooms.delete(k);
  const id=Math.random().toString(36).slice(2,8);rooms.set(id,{pid:String(b.pid||'').slice(0,20),name:String(b.name||'Боец').slice(0,24),style:String(b.style||'').slice(0,20),rounds:b.rounds|0,offer:b.offer,answer:null,t:Date.now()});r.json({id})});
 app.get('/api/room/get',(q,r)=>{const v=rooms.get(q.query.id);r.json(v&&!v.answer?{offer:v.offer}:{})});
 app.post('/api/room/answer',(q,r)=>{const b=q.body||{},v=rooms.get(b.id);if(!v||v.answer||typeof b.answer!='string'||b.answer.length>20000)return r.status(400).json({});v.answer=b.answer;r.json({ok:1})});
 app.get('/api/room/answer',(q,r)=>{const v=rooms.get(q.query.id);r.json({answer:v?v.answer:null})});
 app.post('/api/room/close',(q,r)=>{rooms.delete((q.body||{}).id);r.json({ok:1})})};
