import { weeklyChartPoints } from '../src/domain/chart-sampling';
test('keeps start, final real observation per week, and latest partial week',()=>{
 const points=['2026-10-19','2026-10-20','2026-10-23','2026-10-26','2026-10-30','2026-11-02'].map(date=>({date,value:date}));
 expect(weeklyChartPoints(points).map(p=>p.date)).toEqual(['2026-10-19','2026-10-23','2026-10-30','2026-11-02']);
 expect(points).toHaveLength(6);
});
test('Sunday belongs to preceding week; sparse and single observations remain real',()=>{
 expect(weeklyChartPoints([{date:'2026-11-01'},{date:'2026-10-30'},{date:'2026-11-02'}]).map(p=>p.date)).toEqual(['2026-10-30','2026-11-01','2026-11-02']);
 expect(weeklyChartPoints([])).toEqual([]);
 expect(weeklyChartPoints([{date:'2026-11-02'}])).toEqual([{date:'2026-11-02'}]);
});
