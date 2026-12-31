import { replayHoldings, validBook, type HoldingBook, type Quote, type CorporateAction } from '../src/domain/holdings';
const instrument={id:'FUND:007751',code:'007751',name:'基金',kind:'FUND' as const,category:'FUND' as const};
const book:HoldingBook={version:1,assetId:'a',cutover:'2025-01-02',revision:0,positions:[{id:'p',instrument,channel:'',policies:[{date:'2025-01-02',mode:'CASH'}]}],operations:[{id:'i',positionId:'p',date:'2025-01-02',kind:'INITIAL',shares:'1000',amount:'0',note:'',order:0}],overrides:{},revisions:[]};
const quote=(date:string,value:string):Quote=>({instrumentId:instrument.id,date,value,source:'test',fetchedAt:''});
const dividend:CorporateAction={id:'d',instrumentId:instrument.id,kind:'DIVIDEND',registrationDate:'2025-01-03',exDate:'2025-01-06',payDate:'2025-01-07',perShare:'0.01',source:'test'};
const quotes=[quote('2025-01-02','1'),quote('2025-01-03','1'),quote('2025-01-06','0.99'),quote('2025-01-07','0.99')];
const clone=()=>JSON.parse(JSON.stringify(book)) as HoldingBook;
test('cash distribution preserves value at ex-date and creates one withdrawal at payment',()=>{
 const r=replayHoldings(book,quotes,[dividend],'2025-01-07');
 expect(r.snapshots.find(s=>s.date==='2025-01-06')).toMatchObject({value:'1000.00',receivable:'10.00'});
 expect(r.snapshots.at(-1)).toMatchObject({value:'990.00',receivable:'0.00'});
 expect(r.flows).toEqual([{id:'p:d',operationId:'p:d',date:'2025-01-07',amount:'-10'}]);
 expect(replayHoldings(book,quotes,[dividend],'2025-01-07')).toEqual(r);
});
test('registration holdings survive later sale; fees use actual cash once',()=>{
 const b=clone();b.operations.push({id:'s',positionId:'p',date:'2025-01-06',kind:'SELL',shares:'500',amount:'490',fee:'5',note:'',order:1});
 const r=replayHoldings(b,quotes,[dividend],'2025-01-07'); expect(r.entitlements[0].amount).toBe('10.00');expect(r.flows[0].amount).toBe('-490');expect(r.shares.p).toBe('500');
});
test('reinvestment waits for confirmed shares and does not generate capital',()=>{
 const b=clone();b.positions[0].policies[0].mode='REINVEST';
 let r=replayHoldings(b,quotes,[dividend],'2025-01-07');expect(r.entitlements[0].status).toBe('PENDING');expect(r.snapshots.at(-1)?.value).toBe('1000.00');
 b.overrides['p:d']={shares:'10.10',date:'2025-01-07'};
 r=replayHoldings(b,quotes,[dividend],'2025-01-07');expect(r.shares.p).toBe('1010.1');expect(r.flows).toHaveLength(0);expect(r.snapshots.at(-1)?.receivable).toBe('0.00');
});
test('cutover entitlements excluded even when paid later',()=>{
 expect(replayHoldings(book,quotes,[{...dividend,registrationDate:book.cutover}],'2025-01-07').entitlements).toHaveLength(0);
});
test('missing and stale quotes are never zero or complete',()=>{
 expect(replayHoldings(book,[],[],'2025-01-03').snapshots[0]).toMatchObject({value:null,status:'INSUFFICIENT'});
 const b=clone();b.operations.push({id:'b',positionId:'p',date:'2025-01-03',kind:'BUY',shares:'1',amount:'1',note:'',order:1});
 expect(replayHoldings(b,[quotes[0]],[],'2025-01-03').snapshots.at(-1)?.status).toBe('PARTIAL');
});
test('negative historical balance rejected and full liquidation remains zero',()=>{
 const b=clone();b.operations.push({id:'s',positionId:'p',date:'2025-01-03',kind:'SELL',shares:'1001',amount:'1001',note:'',order:1});
 expect(()=>replayHoldings(b,quotes,[],'2025-01-07')).toThrow('负');b.operations[1].shares='1000';expect(replayHoldings(b,quotes,[],'2025-01-07').snapshots.at(-1)?.value).toBe('0.00');
});
test('split requires confirmed total shares; replay stable',()=>{
 const b=clone(), split:CorporateAction={id:'split',instrumentId:instrument.id,kind:'SPLIT',registrationDate:'2025-01-03',exDate:'2025-01-03',ratio:'2',source:'test'};
 expect(replayHoldings(b,quotes,[split],'2025-01-03').snapshots.at(-1)?.status).toBe('PARTIAL');
 b.overrides['p:split']={shares:'2000',date:'2025-01-03'};expect(replayHoldings(b,quotes,[split],'2025-01-03').shares.p).toBe('2000');
});
test('validation rejects future cutover and listed reinvest policy',()=>{
 expect(()=>validBook({...book,cutover:'2099-01-01'})).toThrow();const b=clone();b.positions[0].instrument.kind='LISTED';b.positions[0].policies[0].mode='REINVEST';expect(()=>validBook(b)).toThrow('场内');
});

test('eight sample positions retain fractional units and correct portfolio totals',()=>{
 const {holdingSamples}=jest.requireActual('../test-fixtures/holdings') as typeof import('../test-fixtures/holdings');
 for(const [assetId,total] of [['US','114955.08'],['CN','238902.89']]) {
  const samples=holdingSamples.filter(p=>p.asset===assetId),b=clone();b.assetId=assetId;b.cutover='2025-10-24';
  b.positions=samples.map(p=>({id:p.code,instrument:{id:p.code,code:p.code,name:p.code,kind:p.kind,category:'FUND'},channel:'',policies:[{date:b.cutover,mode:'CASH'}]}));
  b.operations=samples.map((p,i)=>({id:p.code,positionId:p.code,date:b.cutover,kind:'INITIAL',shares:p.shares,amount:'0',note:'',order:i}));
  expect(replayHoldings(b,samples.map(p=>({instrumentId:p.code,date:b.cutover,value:p.price,source:'test only',fetchedAt:''})),[],b.cutover).snapshots[0].value).toBe(total);
 }
});
