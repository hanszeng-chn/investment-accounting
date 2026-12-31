import {test} from 'node:test';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';import {gunzipSync} from 'node:zlib';import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import vm from 'node:vm';import {encrypt,build} from './build.mjs';
const password='test-only-long-password-for-crypto-validation';
const decode=s=>Buffer.from(s,'base64');
async function decrypt(p,password){const material=await webcrypto.subtle.importKey('raw',Buffer.from(password),'PBKDF2',false,['deriveKey']);const key=await webcrypto.subtle.deriveKey({name:'PBKDF2',salt:decode(p.salt),iterations:p.iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['decrypt']);const raw=Buffer.from(await webcrypto.subtle.decrypt({name:'AES-GCM',iv:decode(p.iv)},key,decode(p.ciphertext)));return p.encoding==='gzip'?gunzipSync(raw):raw;}
test('browser WebCrypto interoperability; wrong password and tampering rejected',async()=>{const source=Buffer.from('<html>持仓 12345.67</html>'),p=encrypt(source,password);assert.deepEqual(await decrypt(p,password),source);await assert.rejects(decrypt(p,password+'wrong'));const damaged=decode(p.ciphertext);damaged[0]^=1;await assert.rejects(decrypt({...p,ciphertext:damaged.toString('base64')},password));const second=encrypt(source,password);assert.notEqual(p.salt,second.salt);assert.notEqual(p.iv,second.iv);assert.notEqual(p.ciphertext,second.ciphertext)});
test('real dashboard encrypted output contains no plaintext; exact round trip',async()=>{const html=readFileSync('outputs/netlify-encrypted-dashboard/index.html','utf8'),p=JSON.parse(html.match(/id="encrypted-payload" type="application\/json">([^<]+)<\/script>/)[1]);const password=readFileSync('data/personal-investment/secrets/dashboard-password.txt','utf8').trimEnd();assert.deepEqual(await decrypt(p,password),readFileSync('data/personal-investment/dashboard/index.html'));assert(!html.includes(password));for(const marker of ['208292.05','A股资产','75211.91','__LEDGER_DATA__'])assert(!html.includes(marker));const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];new vm.Script(js)});
test('refuses to mix plaintext/unexpected files into deploy folder',()=>{const dir=mkdtempSync(join(tmpdir(),'encrypt-dashboard-test-'));try{writeFileSync(join(dir,'raw-ledger.json'),'private');assert.throws(()=>build('data/personal-investment/dashboard/index.html',dir,password),/Unexpected deployment file/)}finally{rmSync(dir,{recursive:true})}});

test("unlock gate permits same-origin live data requests",()=>{const html=readFileSync(new URL("./unlock.html",import.meta.url),"utf8");const policy=html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];const directives=Object.fromEntries(policy.split(";").map(x=>x.trim().split(/\s+/)).filter(x=>x[0]).map(([name,...values])=>[name,values]));assert.deepEqual(directives["connect-src"],["\'self\'"]);assert.deepEqual(directives["default-src"],["\'none\'"]);});

function runUnlockScript(payloadObj,storageMap){
 const html=readFileSync(new URL('./unlock.html',import.meta.url),'utf8');
 const js=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)][0][1];
 const field={value:'',focused:false,focus(){this.focused=true}};
 const submit={disabled:false,textContent:'解锁看板'};
 const error={textContent:''};
 const listeners={};
 const written=[];
 const localStorage={
  getItem:k=>storageMap.has(k)?storageMap.get(k):null,
  setItem:(k,v)=>storageMap.set(k,String(v)),
  removeItem:k=>storageMap.delete(k)
 };
 const document={
  getElementById(id){
   if(id==='encrypted-payload')return {textContent:JSON.stringify(payloadObj)};
   if(id==='password')return field;
   if(id==='submit')return submit;
   if(id==='error')return error;
   if(id==='unlock')return {addEventListener:(ev,fn)=>{listeners[ev]=fn}};
   return null;
  },
  open(){},
  write(s){written.push(s)},
  close(){}
 };
 const sandbox={document,localStorage,crypto:webcrypto,TextEncoder,TextDecoder,Uint8Array,DecompressionStream,AbortController,setTimeout,clearTimeout,atob:s=>Buffer.from(s,'base64').toString('binary'),fetch:()=>Promise.reject(new Error('offline'))};
 sandbox.globalThis=sandbox;
 vm.runInNewContext(js,sandbox);
 return {field,submit,error,listeners,written};
}

test('unlock page caches password in localStorage after decrypt and auto-unlocks on reload',async()=>{
 const plain='<html><body>已解密看板</body></html>';
 const p=encrypt(Buffer.from(plain),password);
 const storage=new Map();

 // 1. 输错密码：不写入 localStorage
 const s1=runUnlockScript(p,storage);
 s1.field.value='wrong-password';
 await s1.listeners.submit({preventDefault(){}});
 assert.equal(storage.size,0);
 assert.equal(s1.written.length,0);
 assert.match(s1.error.textContent,/密码不正确/);

 // 2. 输对密码：解密成功并存入 localStorage
 s1.field.value=password;
 await s1.listeners.submit({preventDefault(){}});
 assert.equal(s1.written[0],plain);
 assert.equal(JSON.parse(storage.get('investment_dashboard_password')).password,password);

 // 2b. gzip 压缩载荷端到端解密验证
 const pGz=encrypt(Buffer.from(plain),password,{gzip:true});
 const sGz=runUnlockScript(pGz,new Map());
 sGz.field.value=password;
 await sGz.listeners.submit({preventDefault(){}});
 assert.equal(sGz.written[0],plain);

 // 3. 再次打开页面：自动使用 localStorage 密码解密
 const s2=runUnlockScript(p,storage);
 for(let i=0;i<50&&s2.written.length===0;i++)await new Promise(r=>setTimeout(r,20));
 assert.equal(s2.written[0],plain);

 // 4. 后端改密导致缓存密码失效：自动清除缓存并提示重新输入
 const pNew=encrypt(Buffer.from(plain),password+'-rotated');
 const s3=runUnlockScript(pNew,storage);
 for(let i=0;i<50&&!s3.error.textContent;i++)await new Promise(r=>setTimeout(r,20));
 assert.equal(s3.written.length,0);
 assert.equal(storage.has('investment_dashboard_password'),false);
 assert.match(s3.error.textContent,/已失效/);
});
