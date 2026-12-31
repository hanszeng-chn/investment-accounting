import { assetReturn } from '../src/ui/reporting';
import { closingComparisonRecords } from '../src/data/benchmark-series';
import type { LedgerRecord } from '../src/domain/types';
jest.mock('../src/data/db', () => ({ getDb: jest.fn() }));
const record = (id: string, date: string, type: LedgerRecord['type'], amount: string, hour: string): LedgerRecord => ({
 note:null, composition:null, channel:null, linkId:null, id, assetId:'a', businessDate:date, type, amount, createdAt:`${date}T${hour}:00:00Z`, updatedAt:`${date}T${hour}:00:00Z`,
});
const initial=record('initial','2025-04-14','TOTAL_ASSETS','101945','10');
test('withdrawal after endpoint valuation does not produce a return spike',()=>{
 const end=record('v','2025-05-07','TOTAL_ASSETS','89591','14');
 const flow=record('f','2025-05-07','TRANSFER','-36662','15');
 const records=[initial,end,flow];
 expect(assetReturn(records,'INVESTOR').value).toBeCloseTo(89591/101945-1);
 expect(closingComparisonRecords(records,'2025-04-14','2025-05-07').map(r=>r.id)).toEqual(['initial','v']);
 const next=record('next','2025-05-09','TOTAL_ASSETS','53442','10');
 expect(closingComparisonRecords([...records,next],'2025-04-14','2025-05-09').map(r=>r.id)).toContain('f');
 expect(assetReturn([...records,next],'INVESTOR').value).not.toBeNull();
});
test('deposit after endpoint valuation does not create a false loss',()=>{
 const end=record('v','2025-05-07','TOTAL_ASSETS','110000','14');
 const flow=record('f','2025-05-07','TRANSFER','30000','15');
 expect(assetReturn([initial,end,flow],'INVESTOR').value).toBeCloseTo(110000/101945-1);
});
test('comparison includes start-date cash flow only when it follows opening valuation',()=>{
 const before=record('before','2025-04-14','TRANSFER','100000','09');
 const after=record('after','2025-04-14','TRANSFER','2000','11');
 const end=record('end','2025-04-15','TOTAL_ASSETS','103945','12');
 const result=closingComparisonRecords([before,initial,after,end],'2025-04-14','2025-04-15');
 expect(result.map(r=>r.id)).toEqual(['initial','after','end']);
 expect(assetReturn(result,'INVESTOR').value).toBe(0);
});
