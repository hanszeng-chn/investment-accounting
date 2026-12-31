/// <reference types="node" />
import { createRequire } from 'node:module';
import type { DatabaseSync as DB } from 'node:sqlite';
import { MIGRATIONS } from '../src/data/schema';
import { saveBook, reviseBook, readBook, cacheQuotes, cacheActions, exportMarket, restoreMarket, readSnapshots } from '../src/data/holdings-service';
import { listRecords } from '../src/data/repositories';
import { buildPayload, restoreBackup } from '../src/data/backup-service';
import { summarize } from '../src/domain/ledger';
import { type HoldingBook } from '../src/domain/holdings';
const {DatabaseSync}=createRequire(__filename)('node:sqlite') as typeof import('node:sqlite');
jest.mock('expo-crypto',()=>({randomUUID:()=>String(Math.random())}));
let mockDb:unknown;
jest.mock('../src/data/db',()=>({getDb:()=>mockDb,getLedgerId:()=> 'test-ledger'}));
jest.mock('expo-document-picker',()=>({}));
jest.mock('expo-file-system',()=>({File:jest.fn(),Paths:{cache:''}}));
jest.mock('expo-sharing',()=>({}));
let db:DB;
const instrument={id:'FUND:007751',code:'007751',name:'基金',kind:'FUND' as const,category:'FUND' as const};
const base:HoldingBook={version:1,assetId:'a',cutover:'2025-01-02',revision:0,positions:[{id:'p',instrument,channel:'',policies:[{date:'2025-01-02',mode:'CASH'}]}],operations:[{id:'i',positionId:'p',date:'2025-01-02',kind:'INITIAL',shares:'1000',amount:'0',note:'',order:0}],overrides:{},revisions:[]};
beforeEach(()=>{
 db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const m of MIGRATIONS)db.exec(m);
 mockDb={execSync:(s:string)=>db.exec(s),runSync:(s:string,...a:(string|number|null)[])=>db.prepare(s).run(...a),getFirstSync:(s:string,...a:(string|number|null)[])=>db.prepare(s).get(...a),getAllSync:(s:string,...a:(string|number|null)[])=>db.prepare(s).all(...a),withTransactionSync:(fn:()=>void)=>{db.exec('BEGIN');try{fn();db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}}};
 db.prepare('INSERT INTO assets(id,name,type,perspective,created_at,updated_at) VALUES (?,?,?,?,?,?)').run('a','a','LONGTERM','INVESTOR','','');
 db.prepare('INSERT INTO records(id,asset_id,business_date,type,amount,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run('manual','a','2025-01-01','TOTAL_ASSETS','1000','','');
 cacheQuotes(['02','03','06','07'].map(d=>({instrumentId:instrument.id,date:`2025-01-${d}`,value:d==='06'||d==='07'?'0.99':'1',source:'test',fetchedAt:''})));
 cacheActions([{id:'d',instrumentId:instrument.id,kind:'DIVIDEND',registrationDate:'2025-01-03',exDate:'2025-01-06',payDate:'2025-01-07',perShare:'0.01',source:'test'}]);
});
afterEach(()=>db.close());
test('repeat publish does not duplicate rights and preserves profit',()=>{
 saveBook(base,0);const n=db.prepare('SELECT COUNT(*) AS n FROM records').get()?.n;saveBook(readBook('a')!,1);expect(db.prepare('SELECT COUNT(*) AS n FROM records').get()?.n).toBe(n);
 expect(listRecords('a').filter(r=>r.type==='TRANSFER')).toHaveLength(1);expect(summarize(listRecords('a'))).toMatchObject({currentValue:'990',profit:'0',netInvested:'990'});
});
test('invalid edit leaves facts and projections unchanged',()=>{
 saveBook(base,0);const before=JSON.stringify(exportMarket());expect(()=>reviseBook('a',b=>b.operations.push({id:'s',positionId:'p',date:'2025-01-03',kind:'SELL',shares:'1001',amount:'1001',note:'',order:1}))).toThrow();expect(JSON.stringify(exportMarket())).toBe(before);
});
test('stale edit rejected; corrected initialization changes later rights',()=>{
 saveBook(base,0);const old=readBook('a')!;reviseBook('a',b=>{b.operations[0].shares='2000';});expect(()=>saveBook(old,old.revision)).toThrow('变化');expect(listRecords('a').find(r=>r.type==='TRANSFER')?.amount).toBe('-20');expect(readSnapshots('a').at(-1)?.value).toBe('1980.00');
});
test('portable state restores offline and replay remains idempotent',()=>{
 saveBook(base,0);const state=exportMarket();db.exec('DELETE FROM generated_records; DELETE FROM valuation_snapshots; DELETE FROM holding_books; DELETE FROM market_quotes; DELETE FROM corporate_actions; DELETE FROM market_sync;');restoreMarket(state);const old=JSON.stringify(readSnapshots('a'));saveBook(readBook('a')!,readBook('a')!.revision);expect(JSON.stringify(readSnapshots('a'))).toBe(old);expect(listRecords('a').filter(r=>r.type==='TRANSFER')).toHaveLength(1);
});

test('v2 complete backup roundtrip and v1 import leave no hidden holdings',()=>{
 saveBook(base,0);const payload=buildPayload();expect(payload.schemaVersion).toBe(2);restoreBackup(payload);expect(readBook('a')?.positions).toHaveLength(1);
 const {market,...legacy}=payload;void market;restoreBackup({...legacy,schemaVersion:1});expect(readBook('a')).toBeNull();
});
test('invalid restore rolls back all existing facts; future version rejected',()=>{
 saveBook(base,0);const payload=buildPayload();
 const invalid=JSON.parse(JSON.stringify(payload));invalid.market.links[0].recordId='missing';expect(()=>restoreBackup(invalid)).toThrow();expect(readBook('a')).not.toBeNull();
 expect(()=>restoreBackup({...payload,schemaVersion:99})).toThrow('版本');expect(readBook('a')).not.toBeNull();
});
test('new asset can establish principal from closing holdings with explicit preview choice',()=>{
 db.prepare("UPDATE records SET business_date='2025-01-03', amount='0' WHERE id='manual'").run();saveBook({...base,baseline:'HOLDINGS'},0);
 expect(summarize(listRecords('a'))).toMatchObject({initialPrincipal:'1000',profit:'0'});
});
test('partial-day transaction not published before a complete valuation endpoint',()=>{
 saveBook(base,0);reviseBook('a',b=>b.operations.push({id:'b',positionId:'p',date:'2025-01-08',kind:'BUY',shares:'100',amount:'100',note:'',order:2}));
 expect(readSnapshots('a').at(-1)?.status).toBe('PARTIAL');expect(summarize(listRecords('a')).profit).toBe('0');
});
