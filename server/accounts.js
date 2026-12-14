'use strict';
const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const sha = (value) => crypto.createHash('sha256').update(value).digest('hex');
const methods = ['СБП', 'Банковская карта', 'ЮMoney', 'Криптовалюта'];
const initialGame = () => ({ cash: [10105256,25400,5200], familyBalance: 8629253, claimed:['steps','family'], until:['26.10.2026','30.10.2026','02.11.2026'], inventory:{inv:{0:['ammo',8],2:['ammo-heavy',14],5:['pistol',1],6:['knife',1],10:['medkit',7],13:['gold',2]},bag:{2:['ammo',6],30:['jacket',1],31:['cash',1200],39:['gold',100]}} });
const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 name TEXT NOT NULL, password_hash TEXT NOT NULL, birth TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, server_id INTEGER REFERENCES servers(id) ON DELETE SET NULL,
 sub_days INTEGER NOT NULL DEFAULT 0 CHECK(sub_days>=0), game_state TEXT NOT NULL, cookies TEXT NOT NULL DEFAULT '{"analytics":true,"marketing":false}'
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS balances (
 user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
 amount INTEGER NOT NULL DEFAULT 0 CHECK(amount>=0), PRIMARY KEY(user_id,server_id)
);
CREATE TABLE IF NOT EXISTS orders (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 recipient_id INTEGER REFERENCES users(id) ON DELETE SET NULL, kind TEXT NOT NULL CHECK(kind IN ('topup','premium')),
 server_name TEXT, rub INTEGER NOT NULL CHECK(rub>0), credited INTEGER NOT NULL DEFAULT 0,
 premium_days INTEGER NOT NULL DEFAULT 0, method TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'demo',
 request_id TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(user_id,request_id)
);
CREATE TABLE IF NOT EXISTS game_actions (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 action TEXT NOT NULL, details TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;
async function hashPassword(password) {
 const salt = crypto.randomBytes(16).toString('hex');
 return salt+':'+(await scrypt(password,salt,64)).toString('hex');
}
async function verifyPassword(password, stored) {
 const [salt,hex] = stored.split(':');
 return crypto.timingSafeEqual(Buffer.from(hex,'hex'),await scrypt(password,salt,64));
}
function accounts(db, {readJsonBody, sendJson, httpError, validateEmail, requireApiKey}) {
 db.exec(SCHEMA);
 const fail=(s,m)=>{throw httpError(s,m)};
 const get=(sql,...args)=>db.prepare(sql).get(...args);
 const all=(sql,...args)=>db.prepare(sql).all(...args);
 const run=(sql,...args)=>db.prepare(sql).run(...args);
 const tx=fn=>{db.exec('BEGIN IMMEDIATE');try{const result=fn();db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}};
 const body=async req=>{const b=await readJsonBody(req);if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'Ожидается JSON-объект');return b;};
 const email=v=>{const e=validateEmail(v);if(e)fail(400,e);return v.trim().toLowerCase();};
 const password=v=>{if(typeof v!=='string'||v.length<8||v.length>128||!/[\p{L}]/u.test(v)||!/\d/.test(v))fail(400,'Пароль: 8–128 символов, буквы и цифры');return v;};
 const birth=v=>{const m=typeof v==='string'&&/^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v);if(!m)fail(400,'Дата рождения: ДД.ММ.ГГГГ');const d=new Date(+m[3],+m[2]-1,+m[1]);const now=new Date();let age=now.getFullYear()-d.getFullYear();if(now<new Date(now.getFullYear(),d.getMonth(),d.getDate()))age--;if(d.getDate()!==+m[1]||d.getMonth()!==+m[2]-1||d.getFullYear()!==+m[3]||age<14||age>100)fail(400,'Некорректная дата рождения (14–100 лет)');return v;};
 const byId=id=>get('SELECT * FROM users WHERE id=?',id);
 const byEmail=e=>get('SELECT * FROM users WHERE email=?',e);
 const serverByName=n=>{const s=typeof n==='string'&&get('SELECT id,name FROM servers WHERE name=?',n);if(!s)fail(400,'Сервер не найден');return s;};
 const publicUser=id=>{const u=byId(id); const s=get('SELECT name FROM servers WHERE id=?',u.server_id);return {id:u.id,email:u.email,name:u.name,birth:u.birth,phone:u.phone,regDate:u.created_at.slice(0,10).split('-').reverse().join('.'),server:s?.name||'',balances:Object.fromEntries(all('SELECT s.name,b.amount FROM balances b JOIN servers s ON s.id=b.server_id WHERE b.user_id=?',id).map(r=>[r.name,r.amount])),subDays:u.sub_days,game:JSON.parse(u.game_state),cookies:JSON.parse(u.cookies),twofa:false};};
 const createSession=(id,remember)=>{const token=crypto.randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires_at<=?',Date.now());run('INSERT INTO sessions VALUES (?,?,?)',sha(token),id,Date.now()+(remember?30*86400000:86400000));return {token,user:publicUser(id)};};
 const auth=req=>{const m=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'');if(!m)fail(401,'Войдите в аккаунт');const tokenHash=sha(m[1]);const row=get('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?',tokenHash,Date.now());if(!row)fail(401,'Сессия истекла. Войдите снова');return {id:row.user_id,tokenHash};};
 const limits=new Map();
 function limit(req,scope,max){const now=Date.now();const key=scope+':'+req.socket.remoteAddress;let v=limits.get(key);if(!v||v.until<=now){v={n:0,until:now+60000};limits.set(key,v);}if(++v.n>max)fail(429,'Слишком много попыток. Повторите через минуту');if(limits.size>1000)for(const [k,x] of limits)if(x.until<=now)limits.delete(k);}
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 return async function handle(req,res,p){
 const m=req.method;
 if(p==='/api/register'&&m==='POST'){
  limit(req,'register',10);const b=await body(req),e=email(b.email),pw=password(b.password),dob=birth(b.birth);
  if(b.terms!==true||b.personal!==true)fail(400,'Необходимо принять условия');if(byEmail(e))fail(409,'Этот email уже зарегистрирован');
  const hash=await hashPassword(pw);if(byEmail(e))fail(409,'Этот email уже зарегистрирован');
  const result=tx(()=>{const id=Number(run('INSERT INTO users(email,name,password_hash,birth,server_id,game_state) VALUES (?,?,?,?,?,?)',e,'Player',hash,dob,get('SELECT id FROM servers ORDER BY id LIMIT 1')?.id??null,JSON.stringify(initialGame())).lastInsertRowid);run('UPDATE users SET name=? WHERE id=?','Player_'+String(id).padStart(2,'0'),id);return createSession(id,true);});return sendJson(res,201,result),true;
 }
 if(p==='/api/login'&&m==='POST'){
  limit(req,'login',15);const b=await body(req),e=email(b.email);if(typeof b.password!=='string'||b.password.length>128)fail(401,'Неверный email или пароль');const u=byEmail(e);if(!u||!(await verifyPassword(b.password,u.password_hash)))fail(401,'Неверный email или пароль');return sendJson(res,200,createSession(u.id,b.remember===true)),true;
 }
 if(p==='/api/logout'&&m==='POST'){const a=auth(req);run('DELETE FROM sessions WHERE token_hash=?',a.tokenHash);return sendJson(res,200,{message:'Выход выполнен'}),true;}
 if(p==='/api/me'&&m==='GET'){return sendJson(res,200,{user:publicUser(auth(req).id)}),true;}
 if(p==='/api/me'&&m==='PATCH'){
  const a=auth(req),b=await body(req);const keys=Object.keys(b).filter(k=>k!=='currentPassword');if(keys.length!==1)fail(400,'Измените одно поле');const k=keys[0];let v=b[k],col;
  if(k==='server'){col='server_id';v=serverByName(v).id;}
  else if(k==='birth'){col='birth';v=birth(v);}
  else if(k==='phone'){col='phone';if(typeof v!=='string'||!/^([\d\s()+-]{1,30})$/.test(v)||!integer(v.replace(/\D/g,'').length,10,12))fail(400,'Некорректный телефон');}
  else if(k==='cookies'){col='cookies';if(!v||typeof v.analytics!=='boolean'||typeof v.marketing!=='boolean')fail(400,'Некорректные настройки');v=JSON.stringify({analytics:v.analytics,marketing:v.marketing});}
  else if(k==='email'||k==='password'){
   limit(req,'profile-password',10);if(typeof b.currentPassword!=='string'||b.currentPassword.length>128||!(await verifyPassword(b.currentPassword,byId(a.id).password_hash)))fail(401,'Неверный текущий пароль');
   if(k==='email'){col='email';v=email(v);const other=byEmail(v);if(other&&other.id!==a.id)fail(409,'Этот email уже используется');}
   else {col='password_hash';v=await hashPassword(password(v));}
  }else fail(400,'Поле нельзя изменить');
  tx(()=>{run(`UPDATE users SET ${col}=? WHERE id=?`,v,a.id);if(k==='password'||k==='email')run('DELETE FROM sessions WHERE user_id=? AND token_hash<>?',a.id,a.tokenHash);});return sendJson(res,200,{user:publicUser(a.id)}),true;
 }
 if(p==='/api/orders'&&m==='GET'){return sendJson(res,200,{orders:all('SELECT id,kind,server_name,rub,credited,premium_days,method,status,created_at FROM orders WHERE user_id=? ORDER BY id DESC',auth(req).id)}),true;}
 if(p==='/api/orders'&&m==='POST'){
  const {id}=auth(req),b=await body(req);if(!methods.includes(b.method)||typeof b.requestId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(b.requestId))fail(400,'Некорректный заказ');
  const result=tx(()=>{const old=get('SELECT * FROM orders WHERE user_id=? AND request_id=?',id,b.requestId);if(old)return {order:old,user:publicUser(id)};
   let rub,credited=0,days=0,s=null,recipient=id;
   if(b.kind==='topup'){
    if(!integer(b.rub,50,100000))fail(400,'Сумма от 50 до 100 000 ₽');rub=b.rub;s=serverByName(b.server);credited=rub*2;
    if(b.package===true){const bonuses={100:0,250:0,500:100,1250:375,2500:1000};if(!Object.hasOwn(bonuses,rub))fail(400,'Пакет не найден');credited+=bonuses[rub];}
    if(b.mode==='friend'){if(typeof b.recipient!=='string'||b.recipient.length>254)fail(400,'Укажите ник, email или ID получателя');const r=b.recipient.trim();const target=get('SELECT id FROM users WHERE email=? OR name=? COLLATE NOCASE OR CAST(id AS TEXT)=?',r,r,r.replace(/^#0*/,''));if(!target)fail(404,'Получатель не зарегистрирован');recipient=target.id;}else if(b.mode!=='self')fail(400,'Неизвестный получатель');
    run('INSERT INTO balances VALUES (?,?,?) ON CONFLICT(user_id,server_id) DO UPDATE SET amount=amount+excluded.amount',recipient,s.id,credited);
   }else if(b.kind==='premium'){const prices={30:1290,90:3290,365:9990};days=b.days;if(!integer(days,30,365)||!Object.hasOwn(prices,days))fail(400,'Неизвестный срок');rub=prices[days];run('UPDATE users SET sub_days=sub_days+? WHERE id=?',days,id);}else fail(400,'Неизвестный тип заказа');
   const oid=Number(run('INSERT INTO orders(user_id,recipient_id,kind,server_name,rub,credited,premium_days,method,request_id) VALUES (?,?,?,?,?,?,?,?,?)',id,recipient,b.kind,s?.name??null,rub,credited,days,b.method,b.requestId).lastInsertRowid);return {order:get('SELECT * FROM orders WHERE id=?',oid),user:publicUser(id)};});return sendJson(res,201,result),true;
 }
 if(p==='/api/game-actions'&&m==='POST'){
  const {id}=auth(req),b=await body(req);const result=tx(()=>{const g=JSON.parse(byId(id).game_state);const i=b.charIndex;
   if(b.action==='claim'){if(!['veteran','magnate'].includes(b.award)||g.claimed.includes(b.award))fail(400,'Награда недоступна');g.claimed.push(b.award);}
   else if(b.action==='use'){if(!['inv','bag'].includes(b.bag)||!integer(b.index,0,39))fail(400,'Неверный слот');const item=g.inventory[b.bag][b.index];if(!item)fail(400,'Слот пуст');if(item[1]<=1)delete g.inventory[b.bag][b.index];else item[1]--;}
   else if(b.action==='extend'){if(!integer(i,0,2)||!integer(b.property,0,2)||![7,14,30].includes(b.days))fail(400,'Некорректное продление');const cost=[24000,13600,2100][b.property]*b.days;if(g.cash[i]<cost)fail(400,'Недостаточно средств');g.cash[i]-=cost;const [d,mo,y]=g.until[b.property].split('.').map(Number);const date=new Date(Date.UTC(y,mo-1,d+b.days));g.until[b.property]=date.toISOString().slice(0,10).split('-').reverse().join('.');}
   else if(b.action==='deposit'){if(!integer(i,0,2)||!integer(b.amount,1,g.cash[i]))fail(400,'Недостаточно средств или неверная сумма');g.cash[i]-=b.amount;g.familyBalance+=b.amount;}
   else if(b.action==='invite'){if(typeof b.recipient!=='string'||b.recipient.length<3||b.recipient.length>32)fail(400,'Введите ник или ID');}
   else if(b.action==='property'){if(!integer(b.property,0,2)||!['Сменить замок','Пригласить жильца','Улучшить хранилище'].includes(b.request))fail(400,'Некорректная заявка');}
   else if(b.action!=='leave')fail(400,'Неизвестное действие');
   run('UPDATE users SET game_state=? WHERE id=?',JSON.stringify(g),id);run('INSERT INTO game_actions(user_id,action,details) VALUES (?,?,?)',id,b.action,JSON.stringify(b));return publicUser(id);});return sendJson(res,200,{user:result}),true;
 }
 if(p==='/api/admin/database'&&m==='GET'){
  if(!process.env.ADMIN_API_KEY)fail(403,'Задайте ADMIN_API_KEY на сервере');requireApiKey(req);
  const queries={servers:'SELECT * FROM servers ORDER BY id DESC LIMIT 100',users:'SELECT id,name,email,created_at,server_id,sub_days FROM users ORDER BY id DESC LIMIT 100',subscribers:'SELECT * FROM subscribers ORDER BY id DESC LIMIT 100',balances:'SELECT * FROM balances LIMIT 100',orders:'SELECT id,user_id,recipient_id,kind,server_name,rub,credited,premium_days,status,created_at FROM orders ORDER BY id DESC LIMIT 100',game_actions:'SELECT id,user_id,action,created_at FROM game_actions ORDER BY id DESC LIMIT 100',sessions:'SELECT user_id,expires_at FROM sessions LIMIT 100'};
  return sendJson(res,200,{tables:Object.entries(queries).map(([name,sql])=>({name,count:get(`SELECT COUNT(*) AS n FROM ${name}`).n,columns:all(`PRAGMA table_info(${name})`).map(c=>({name:c.name,type:c.type})),rows:all(sql)}))}),true;
 }
 return false;
 };
}
module.exports={accounts};
