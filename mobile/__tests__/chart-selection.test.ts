import { ChartSelectionGesture, closestChartDate, selectedNumber, selectedColor, viewBoxTouchX } from '../src/domain/chart-selection';
beforeEach(() => jest.useFakeTimers()); afterEach(() => jest.useRealTimers());
test('200ms hold enters; release clears and removes timers', () => {
 const select=jest.fn(),g=new ChartSelectionGesture(select); g.start(40,80);jest.advanceTimersByTime(199);expect(g.active).toBe(false);jest.advanceTimersByTime(1);expect(g.active).toBe(true);expect(select).toHaveBeenLastCalledWith(40);g.end();expect(select).toHaveBeenLastCalledWith(null);expect(jest.getTimerCount()).toBe(0);
});
test('tap, cancellation and disposal never leave a delayed selection',()=>{
 const select=jest.fn(),g=new ChartSelectionGesture(select);g.start(10,20);g.end();jest.advanceTimersByTime(300);expect(select.mock.calls.every(([x])=>x===null)).toBe(true);g.start(10,20);g.dispose();select.mockClear();jest.advanceTimersByTime(300);expect(select).not.toHaveBeenCalled();
});
test('horizontal move enters, vertical move yields before entry and stays locked after entry',()=>{
 const select=jest.fn(),g=new ChartSelectionGesture(select);g.start(50,80);g.move(51,100);expect(g.active).toBe(false);jest.advanceTimersByTime(300);expect(g.active).toBe(false);g.start(50,80);g.move(70,81);expect(g.active).toBe(true);g.move(71,140);expect(select).toHaveBeenLastCalledWith(71);expect(g.active).toBe(true);
});
test('direction compares adjacent events and any move removes delayed callback',()=>{
 const g=new ChartSelectionGesture(jest.fn());g.start(100,100);g.move(101,110);g.move(110,111);expect(g.active).toBe(true);expect(jest.getTimerCount()).toBe(0);
});
test('another DOWN cancels the old timer',()=>{
 const select=jest.fn(),g=new ChartSelectionGesture(select);g.start(10,0);jest.advanceTimersByTime(100);g.start(90,0);jest.advanceTimersByTime(100);expect(g.active).toBe(false);jest.advanceTimersByTime(100);expect(select).toHaveBeenLastCalledWith(90);
});
test('snap uses real drawn dates and clamps both ends',()=>{
 const dates=['2025-01-01','2025-01-02','2025-01-11'];expect(closestChartDate(dates,-10)).toBe(0);expect(closestChartDate(dates,900)).toBe(2);expect(closestChartDate(dates,34+274*.1)).toBe(1);expect(closestChartDate(['2025-01-01','2025-01-03'],171)).toBe(1);expect(closestChartDate([],90)).toBeNull();
});
test('SVG meet letterboxing maps touches on narrow and wide viewports',()=>{
 expect(viewBoxTouchX(160,320)).toBe(160);expect(viewBoxTouchX(200,400)).toBe(160);expect(viewBoxTouchX(320,640)).toBeCloseTo(160);
});
test('readout uses original signs, half-up rounding, grouping, colors and missing state',()=>{
 expect(selectedNumber(.12345,true,true)).toBe('+12.35%');expect(selectedNumber(-.01235,true,true)).toBe('-1.24%');expect(selectedNumber(12345.6,false)).toBe('12,345.60');expect(selectedNumber(0,true,true)).toBe('0.00%');expect(selectedNumber(null,true)).toBe('--');expect(selectedColor(-1)).toBe('#2eb88a');expect(selectedColor(null)).toBe('#bfbfbf');
});
