'use strict';
// Только чтение локального файла SQLite. Не выводим пароли, токены и личные сведения.
const path=require('node:path');
const {DatabaseSync}=require('node:sqlite');
try {process.loadEnvFile(path.join(__dirname,'.env'));} catch(e){if(e.code!=='ENOENT')throw e;}
const file=path.resolve(__dirname,process.env.DB_PATH||'data/majestic.db');
console.log('SQLite:',file);
const db=new DatabaseSync(file,{readOnly:true});
for(const [name,query] of Object.entries({
  servers:'SELECT id,name,online,"max" FROM servers',
  users:'SELECT id,name,created_at,server_id,sub_days FROM users',
  subscribers:'SELECT id,server_id,created_at FROM subscribers',
  balances:'SELECT user_id,server_id,amount FROM balances',
  orders:'SELECT id,user_id,kind,server_name,rub,credited,premium_days,status FROM orders',
  game_actions:'SELECT id,user_id,action,created_at FROM game_actions',
  sessions:'SELECT user_id,expires_at FROM sessions'
})){
  console.log('\n'+name); console.table(db.prepare(query+' LIMIT 100').all());
}
db.close();
