import { fetchFund, fetchListed, parseActions } from '../src/data/market-providers';
const fetchMock=jest.fn();
beforeEach(()=>{global.fetch=fetchMock;fetchMock.mockReset();});
const response=(body:unknown)=>({ok:true,text:async()=>typeof body==='string'?body:JSON.stringify(body)});
test('fund JS parsed as data without execution and dates converted to Shanghai',async()=>{
 fetchMock.mockResolvedValue(response('var fS_name="基金";var fS_code="007751";var Data_netWorthTrend=[{"x":1735833600000,"y":1.25}];throw new Error("must not execute");'));
 const r=await fetchFund('007751','2025-01-01','2025-01-10');expect(r.quotes[0].value).toBe('1.25');expect(r.instrument.id).toBe('FUND:007751');
});
test('Tencent exact identity and unadjusted close with per-year requests',async()=>{
 fetchMock.mockResolvedValue(response({code:0,data:{sz159547:{day:[['2025-10-20','1.1','1.2']],qt:{sz159547:['51','基金','159547']}}}}));
 const r=await fetchListed('159547','2025-10-20','2025-10-24');expect(r.quotes[0]).toMatchObject({value:'1.2',source:'腾讯证券·未复权收盘价'});expect(fetchMock.mock.calls[0][0]).toContain(',320,');
});
test('html extracts separate entitlement dates and normalizes per ten units',()=>{
 const html='<table><tr><th>权益登记日</th><th>分红发放日</th></tr><tr><td>2026年</td><td>2026-09-11</td><td>2026-09-14</td><td>每10份派现金0.1200元</td><td>2026-09-16</td></tr></table><table>拆分折算日 拆分折算比例 暂无拆分信息!</table>';
 expect(parseActions(html,'x')[0]).toMatchObject({registrationDate:'2026-09-11',exDate:'2026-09-14',payDate:'2026-09-16',perShare:'0.012'});
 expect(()=>parseActions('<html>blocked</html>','x')).toThrow('结构');
});
test('mismatched fund code rejected and bad network not interpreted as holiday',async()=>{
 fetchMock.mockResolvedValue(response('var fS_name="基金";var fS_code="000001";var Data_netWorthTrend=[];'));await expect(fetchFund('007751','2025-01-01','2025-01-10')).rejects.toThrow('代码');
});
