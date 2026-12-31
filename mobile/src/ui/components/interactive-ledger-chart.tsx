import { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, PanResponder, PixelRatio, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { ChartSelectionGesture, closestChartDate, selectedNumber, viewBoxTouchX } from '@/domain/chart-selection';
import { useTheme } from '../theme-provider';
import { AppText } from './text';

interface Props {
  dates: string[];
  values: (number | null)[];
  expected: number[];
  benchmark: { date: string; value: number }[];
  percent: boolean;
  min: number;
  max: number;
  selected: number | null;
  onSelect: (index: number | null) => void;
}
export function InteractiveLedgerChart(props: Props) {
  const { colors } = useTheme();
  const current = useRef(props);
  const widthRef = useRef(320);
  const [width,setWidth] = useState(320);
  useEffect(() => { current.current = props; }, [props]);
  const [controller] = useState(() => new ChartSelectionGesture(() => undefined));
  useEffect(() => { controller.setListener(x => {
    props.onSelect(x === null ? null : closestChartDate(props.dates, viewBoxTouchX(x, widthRef.current)));
  }); }, [controller, props]);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) >= Math.abs(gesture.dy),
    onPanResponderGrant: event => controller.start(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderMove: event => controller.move(event.nativeEvent.locationX, event.nativeEvent.locationY),
    onPanResponderRelease: () => controller.end(),
    onPanResponderTerminate: () => controller.end(),
    onPanResponderTerminationRequest: () => !controller.active,
    onShouldBlockNativeResponder: () => controller.active,
  }), [controller]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => { if(state !== 'active')controller.end(); });
    return () => { listener.remove(); controller.dispose(); current.current.onSelect(null); };
  }, [controller]);
  const { dates, values, expected, benchmark, percent, min, max, selected } = props;
  const x = (date: string) => 34 + (Date.parse(date) - Date.parse(dates[0])) / Math.max(1, Date.parse(dates[dates.length - 1]) - Date.parse(dates[0])) * 274;
  const y = (value: number) => 145 - (value - min) / (max - min || 1) * 120;
  const points = (data: (number | null)[]) => data.flatMap((value, i) => value === null ? [] : [`${x(dates[i])},${y(value)}`]).join(' ');
  const selectedDate = selected === null ? null : dates[selected];
  const value = selected === null ? null : values[selected];
  const fallback = selected === null ? 0 : percent ? expected[selected] ?? 0 : 0;
  const sx = selectedDate ? x(selectedDate) : 0, sy = y(value ?? fallback);
  const bubbleValue = selectedNumber(percent ? (value ?? fallback) / 100 : value ?? fallback, percent);
  const scale=Math.min(width/320,220/170), dp=(v:number)=>v/scale;
  const dateWidth = dp(70), dateX = Math.max(0, Math.min(320 - dateWidth, sx - dateWidth / 2));
  // Label stays beside Y axis, not beside the finger. Keep it inside the viewport.
  const valueWidth = Math.max(dp(38), bubbleValue.length * dp(5.5) + dp(12)), valueX = 31 - valueWidth;
  return <View onLayout={event => { widthRef.current = event.nativeEvent.layout.width; setWidth(event.nativeEvent.layout.width); }} {...pan.panHandlers} testID="interactive-ledger-chart" accessibilityLabel="长按或横向拖动查看图表数据" style={{ marginTop: 12 }}>
    <Svg style={{overflow: 'visible'}} pointerEvents="none" width="100%" height={220} viewBox="0 0 320 170">
      {[0, 1, 2].map(i => { const value = min + (max - min) * i / 2, rowY = 145 - i * 60; return <Svg key={i}><Line x1={34} x2={308} y1={rowY} y2={rowY} stroke={colors.separator} strokeWidth={0.4} strokeDasharray="2 3" /><SvgText x={30} y={rowY + 3} fontSize={8} fill={colors.textSub} textAnchor="end">{value.toFixed(1)}{percent ? '%' : ''}</SvgText></Svg>; })}
      {percent && benchmark.length > 1 ? <Polyline points={benchmark.map(p => `${x(p.date)},${y(p.value)}`).join(' ')} fill="none" stroke="#804d8a" strokeWidth={1.5} /> : null}
      {percent ? <Polyline points={points(expected)} fill="none" stroke={colors.textSub} strokeWidth={1} strokeDasharray="2 3" /> : null}
      <Line x1={12} x2={308} y1={145} y2={145} stroke={colors.separator} strokeWidth={0.5} />
      <Polyline points={points(values)} fill="none" stroke={colors.brand} strokeWidth={2} />
      {selectedDate ? <>
        <Line x1={34} x2={308} y1={sy} y2={sy} stroke="#4f4f4f" strokeWidth={dp(.5)} strokeDasharray={`${8/PixelRatio.get()/scale} ${5/PixelRatio.get()/scale}`} />
        <Line x1={sx} x2={sx} y1={25} y2={145} stroke="#4f4f4f" strokeWidth={dp(.5)} strokeDasharray={`${8/PixelRatio.get()/scale} ${5/PixelRatio.get()/scale}`} />
        <Circle cx={sx} cy={sy} r={dp(3)} fill={colors.card} stroke={value === null ? '#bfbfbf' : '#009af5'} strokeWidth={dp(2)} />
        <Rect x={valueX} y={sy - dp(10)} width={valueWidth} height={dp(20)} rx={dp(2)} fill="#009af5" />
        <SvgText x={valueX + valueWidth / 2} y={sy + dp(3)} fontSize={dp(10)} textAnchor="middle" fill="#fff">{bubbleValue}</SvgText>
        <Rect x={dateX} y={151} width={dateWidth} height={dp(16)} rx={dp(2)} fill="#009af5" />
        <SvgText x={dateX + dateWidth / 2} y={151+dp(11)} fontSize={dp(10)} textAnchor="middle" fill="#fff">{selectedDate}</SvgText>
      </> : null}
    </Svg>
    <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'space-between' }}><AppText variant="caption" color={colors.textSub}>{dates[0]?.slice(5)}</AppText><AppText variant="caption" color={colors.textSub}>{dates.at(-1)?.slice(5)}</AppText></View>
  </View>;
}
