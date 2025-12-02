import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Area, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine,
  ComposedChart, Line, Bar
} from 'recharts';
import { Stock, ChartPoint, KLinePoint, ChartType } from '../types';
import { getIntradayChart, getKLineChart, getMarketFromSecid } from '../services/eastMoneyService';
import { getCryptoChartData } from '../services/binanceService';
import { Loader2, ArrowLeft, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface StockChartProps {
  stock: Stock;
  onBack: () => void;
  isDark: boolean;
}

// Global cache to store data across component mounts.
const dataCache = new Map<string, any>();

// Helper to format volume numbers
const formatTooltipVolume = (val: number) => {
  if (typeof val !== 'number' || isNaN(val)) return '--';
  if (val >= 1000000000) return (val / 1000000000).toFixed(2) + 'B';
  if (val >= 100000000) return (val / 100000000).toFixed(2) + '亿';
  if (val >= 1000000) return (val / 1000000).toFixed(2) + 'M';
  if (val >= 1000) return (val / 1000).toFixed(2) + 'K';
  return val.toFixed(0);
};

// --- Helper: Generate Trading Time Points ---
const generateTradingTimePoints = (market: string) => {
  const points: string[] = [];
  const addRange = (start: string, end: string) => {
    let [h, m] = start.split(':').map(Number);
    const [endH, endM] = end.split(':').map(Number);

    while (h < endH || (h === endH && m <= endM)) {
      points.push(`${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`);
      m++;
      if (m === 60) {
        m = 0;
        h++;
      }
    }
  };

  if (market === 'CN') {
    // 9:30 - 11:30, 13:00 - 15:00
    addRange('09:30', '11:30');
    addRange('13:00', '15:00');
  } else if (market === 'HK') {
    // 9:30 - 12:00, 13:00 - 16:00
    addRange('09:30', '12:00');
    addRange('13:00', '16:00');
  } else if (market === 'US') {
    // 9:30 - 16:00
    addRange('09:30', '16:00');
  } else {
    // Default fallback
    addRange('09:30', '15:00');
  }
  return points;
};

// --- Custom Tooltip Component for Intraday ---
const CustomIntradayTooltip = ({ active, payload, priceFormatter }: any) => {
  if (!active || !payload || !payload.length || !payload[0]) return null;

  const data = payload[0].payload;
  if (!data) return null;

  return (
    <div className="bg-popover p-3 rounded-xl shadow-md border border-border text-xs z-50 min-w-[140px] pointer-events-none">
      <div className="font-bold text-popover-foreground mb-2 border-b border-border pb-1">
        {data.time}
      </div>
      <div className="grid grid-cols-[36px_1fr] gap-y-1 gap-x-2 items-center">
        <span className="text-muted-foreground text-[10px] uppercase">Price</span>
        <span className="text-right font-mono font-bold text-foreground">{priceFormatter(data.price)}</span>

        <span className="text-muted-foreground text-[10px] uppercase">Avg</span>
        <span className="text-right font-mono font-bold text-yellow-500">{data.avg ? priceFormatter(data.avg) : '--'}</span>

        <span className="text-muted-foreground text-[10px] uppercase">Vol</span>
        <span className="text-right font-mono text-popover-foreground opacity-80">
          {formatTooltipVolume(data.volume)}
        </span>
      </div>
    </div>
  );
};

// --- Custom Tooltip Component for K-Line ---
const CustomKLineTooltip = ({ active, payload, priceFormatter, showMA }: any) => {
  if (!active || !payload || !payload.length || !payload[0]) return null;

  // Payload[0] is the first data item. We need the full payload object from the data array.
  const data = payload[0].payload;
  if (!data) return null;

  // Determine color based on Open/Close
  const isUp = data.close >= data.open;
  const colorClass = isUp ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400';

  return (
    <div className="bg-popover p-3 rounded-xl shadow-md border border-border text-xs z-50 min-w-[140px] pointer-events-none">
      <div className="font-bold text-popover-foreground mb-2 border-b border-border pb-1">
        {data.date}
      </div>
      <div className="grid grid-cols-[36px_1fr] gap-y-1 gap-x-2 items-center">
        <span className="text-muted-foreground text-[10px] uppercase">Open</span>
        <span className={`text-right font-mono font-bold ${colorClass}`}>{priceFormatter(data.open)}</span>

        <span className="text-muted-foreground text-[10px] uppercase">High</span>
        <span className={`text-right font-mono font-bold ${colorClass}`}>{priceFormatter(data.high)}</span>

        <span className="text-muted-foreground text-[10px] uppercase">Low</span>
        <span className={`text-right font-mono font-bold ${colorClass}`}>{priceFormatter(data.low)}</span>

        <span className="text-muted-foreground text-[10px] uppercase">Close</span>
        <span className={`text-right font-mono font-bold ${colorClass}`}>{priceFormatter(data.close)}</span>

        <span className="text-muted-foreground text-[10px] uppercase">Vol</span>
        <span className="text-right font-mono text-popover-foreground opacity-80">
          {formatTooltipVolume(data.volume)}
        </span>
      </div>

      {/* Moving Averages Details Toggle Area */}
      <div className="mt-2 pt-2 border-t border-border">
        {showMA ? (
          <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
            {data.ma5 && <span className="text-yellow-500 whitespace-nowrap">MA5: {priceFormatter(data.ma5)}</span>}
            {data.ma10 && <span className="text-blue-500 whitespace-nowrap">MA10: {priceFormatter(data.ma10)}</span>}
            {data.ma20 && <span className="text-purple-500 whitespace-nowrap">MA20: {priceFormatter(data.ma20)}</span>}
            {data.ma30 && <span className="text-green-500 whitespace-nowrap">MA30: {priceFormatter(data.ma30)}</span>}
            {data.ma60 && <span className="text-slate-400 whitespace-nowrap">MA60: {priceFormatter(data.ma60)}</span>}
          </div>
        ) : (
          <div className="text-[10px] text-center text-muted-foreground opacity-60 italic transform scale-90">
            Tap chart for MA details
          </div>
        )}
      </div>
    </div>
  );
};

// ... (keep CandleStickShape)

// ... (inside StockChart)



// --- Custom Shape for Standard Candlestick ---
const CandleStickShape = (props: any) => {
  const { x, y, width, height, payload } = props;

  // Guard against missing data
  if (!payload ||
    payload.open === undefined ||
    payload.close === undefined ||
    payload.high === undefined ||
    payload.low === undefined
  ) return null;

  const { open, close, high, low } = payload;
  const isUp = close > open;
  const color = isUp ? '#ef4444' : '#22c55e'; // Red : Green

  // Calculate pixel coordinates without relying on yAxis.scale
  const range = high - low;
  const ratio = range === 0 ? 0 : height / range;

  // Pixel(Val) = y + (High - Val) * ratio
  const yOpen = y + (high - open) * ratio;
  const yClose = y + (high - close) * ratio;
  const yHigh = y;
  const yLow = y + height;

  // Body Geometry
  const bodyTop = Math.min(yOpen, yClose);
  const bodyBottom = Math.max(yOpen, yClose);
  let bodyHeight = bodyBottom - bodyTop;

  // Ensure minimum visual height (1px) for Doji/Flat prices
  if (bodyHeight < 1) bodyHeight = 1;

  // Center X coordinate
  const cx = x + width / 2;

  return (
    <g>
      {/* Wick: High to Low (Centered) */}
      <line
        x1={cx}
        y1={yHigh}
        x2={cx}
        y2={yLow}
        stroke={color}
        strokeWidth={1}
      />

      {/* Body: Open to Close */}
      <rect
        x={x}
        y={bodyTop}
        width={width}
        height={bodyHeight}
        fill={color}
      />
    </g>
  );
};

const StockChart: React.FC<StockChartProps> = ({ stock, onBack, isDark }) => {
  const [chartType, setChartType] = useState<ChartType>(ChartType.Intraday);
  const [intradayData, setIntradayData] = useState<ChartPoint[]>([]);
  const [kLineData, setKLineData] = useState<KLinePoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Toggle for MA details in Tooltip
  const [showMA, setShowMA] = useState(true);

  // State for K-Line Zooming
  const [zoomRange, setZoomRange] = useState<{ startIndex: number; endIndex: number } | null>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      const cacheKey = `${stock.secid}_${chartType}_${stock.type}`;

      // 1. Check Cache First
      if (dataCache.has(cacheKey)) {
        const cached = dataCache.get(cacheKey);
        if (chartType === ChartType.Intraday) {
          setIntradayData(cached);
        } else {
          setKLineData(cached);
        }
        setError(null);
        return;
      }

      // 2. If not in cache, fetch
      setLoading(true);
      setError(null);

      if (chartType === ChartType.Intraday) setIntradayData([]);
      else setKLineData([]);

      try {
        if (stock.type === 'crypto') {
          // --- Crypto Data Fetching ---
          const data = await getCryptoChartData(stock.secid, chartType);

          if (chartType === ChartType.Intraday) {
            const iData = data as ChartPoint[];
            if (iData.length > 0) {
              dataCache.set(cacheKey, iData);
              setIntradayData(iData);
            } else {
              setError("No data");
            }
          } else {
            const kData = data as KLinePoint[];
            if (kData.length > 0) {
              dataCache.set(cacheKey, kData);
              setKLineData(kData);
            } else {
              setError("No data");
            }
          }
        } else {
          // --- Stock Data Fetching ---
          if (chartType === ChartType.Intraday) {
            const data = await getIntradayChart(stock.secid);
            const validData = data.filter(d => !isNaN(d.price) && d.price > 0);

            if (validData.length > 0) {
              dataCache.set(cacheKey, validData);
              setIntradayData(validData);
            } else {
              setError("No intraday data available");
            }
          } else {
            let period = 101;
            if (chartType === ChartType.WeekK) period = 102;
            if (chartType === ChartType.MonthK) period = 103;

            const data = await getKLineChart(stock.secid, period);
            const validData = data.filter(d => !isNaN(d.close) && d.close > 0 && !isNaN(d.open) && d.open > 0);

            if (validData.length > 0) {
              dataCache.set(cacheKey, validData);
              setKLineData(validData);
            } else {
              console.warn(`No valid K-Line data found for period ${period}`);
              setError("No Chart Data");
            }
          }
        }
      } catch (e) {
        console.error("Chart fetch error:", e);
        setError("Failed to load chart");
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [stock.secid, stock.type, chartType]);

  // Real-time Polling for Crypto Intraday (1s interval)
  useEffect(() => {
    // Only for Crypto and Intraday view
    if (stock.type !== 'crypto' || chartType !== ChartType.Intraday) return;

    let isMounted = true;
    const intervalId = setInterval(async () => {
      try {
        // Re-fetch the entire intraday chart or just the latest point?
        // getCryptoChartData fetches klines. 
        // For 1s updates, fetching the whole kline history every second is heavy but robust.
        // Given the user asked for "1s interval HTTP polling", let's do it.
        const data = await getCryptoChartData(stock.secid, chartType);
        const iData = data as ChartPoint[];

        if (isMounted && iData.length > 0) {
          // Update Cache
          const cacheKey = `${stock.secid}_${ChartType.Intraday}_${stock.type}`;
          dataCache.set(cacheKey, iData);
          setIntradayData(iData);
        }
      } catch (e) {
        console.error("Polling Error", e);
      }
    }, 1000);

    return () => {
      isMounted = false;
      clearInterval(intervalId);
    };
  }, [stock.secid, stock.type, chartType]);

  // --- Process Intraday Data for Full Day Display ---
  const fullDayIntradayData = useMemo(() => {
    if (chartType !== ChartType.Intraday || stock.type === 'crypto') return intradayData;
    if (intradayData.length === 0) return [];

    const market = stock.market || (stock.secid ? getMarketFromSecid(stock.secid) : 'CN');
    const timePoints = generateTradingTimePoints(market);

    // Create a map for quick lookup
    const dataMap = new Map(intradayData.map(d => [d.time, d]));

    // Fill data
    let lastValidData: ChartPoint | null = null;

    return timePoints.map(time => {
      if (dataMap.has(time)) {
        lastValidData = dataMap.get(time)!;
        return lastValidData;
      }
      // If no data for this time, return a placeholder with null price to break line
      // OR return empty object. Recharts handles nulls by breaking the line or skipping.
      // We want the X-axis to exist, but no line.
      return { time, price: null as any, avg: null as any, volume: 0 };
    });
  }, [intradayData, chartType, stock.type, stock.market, stock.secid]);

  const isUp = (stock.percent || 0) >= 0;
  const trendColor = isUp ? '#ef4444' : '#22c55e';
  const areaGradientStart = isUp ? '#ef4444' : '#22c55e';

  // Theme Colors
  const axisColor = isDark ? '#a1a1aa' : '#71717a'; // zinc-400 : zinc-500
  const gridColor = isDark ? '#27272a' : '#e4e4e7'; // zinc-800 : zinc-200
  const tooltipBg = isDark ? '#09090b' : '#ffffff';
  const tooltipText = isDark ? '#fafafa' : '#09090b';

  // Domain Calculation
  const getDomain = (domain: any): [number, number] => {
    const [dataMin, dataMax] = domain;
    if (!isFinite(dataMin) || !isFinite(dataMax)) return [0, 0];
    if (dataMin === dataMax) {
      const buffer = dataMin === 0 ? 1 : Math.abs(dataMin * 0.02);
      return [dataMin - buffer, dataMax + buffer];
    }
    const padding = (dataMax - dataMin) * 0.05;
    return [dataMin - padding, dataMax + padding];
  };

  // Format price decimals based on asset type and value
  const formatAxisPrice = (val: number) => {
    if (typeof val !== 'number' || isNaN(val)) return '';
    if (stock.type === 'crypto' && val < 1) return val.toFixed(4);
    return val.toFixed(2);
  };

  const formatPercentAxis = (val: number) => {
    if (!stock.preClose) return '';
    const percent = ((val - stock.preClose) / stock.preClose) * 100;
    return (percent > 0 ? '+' : '') + percent.toFixed(2) + '%';
  };

  const getCurrencySymbol = () => {
    if (stock.type === 'crypto') return '$';
    // Ensure we have a fallback if stock.market is missing
    const market = stock.market || (stock.secid ? getMarketFromSecid(stock.secid) : 'CN');
    switch (market) {
      case 'HK': return 'HK$';
      case 'US': return '$';
      case 'CN': default: return '¥';
    }
  };

  const formatDisplayPrice = (val: number) => {
    if (typeof val !== 'number' || isNaN(val)) return '--';
    return getCurrencySymbol() + formatAxisPrice(val);
  };

  const tabs = [
    { type: ChartType.Intraday, label: '分时' },
    { type: ChartType.DayK, label: '日K' },
    { type: ChartType.WeekK, label: '周K' },
    { type: ChartType.MonthK, label: '月K' },
  ];

  // Process Data for K-Line (add color and MAs)
  const processedKLineData = useMemo(() => {
    return kLineData.map((item, index, array) => {
      // Helper calculate SMA (Simple Moving Average)
      const calculateMA = (days: number) => {
        if (index < days - 1) return null;
        let sum = 0;
        for (let i = 0; i < days; i++) {
          const val = array[index - i].close;
          if (typeof val !== 'number' || isNaN(val)) return null;
          sum += val;
        }
        const avg = sum / days;
        if (isNaN(avg)) return null;

        // Rounding to avoid long floats (e.g. 230.492000002)
        // Use 4 decimals for crypto, 2 for stocks generally
        const decimals = stock.type === 'crypto' ? 4 : 2;
        return parseFloat(avg.toFixed(decimals));
      };

      return {
        ...item,
        // 'wick' dataKey is used for the Bar to determine the Y-Axis range (Low to High)
        wick: [item.low, item.high],
        color: item.close > item.open ? '#ef4444' : '#22c55e',
        ma5: calculateMA(5),
        ma10: calculateMA(10),
        ma20: calculateMA(20),
        ma30: calculateMA(30),
        ma60: calculateMA(60)
      };
    });
  }, [kLineData, stock.type]);

  // Derived Data: Slice the K-Line data based on Zoom Range for rendering
  const visibleKLineData = useMemo(() => {
    if (!zoomRange || processedKLineData.length === 0) return processedKLineData;
    return processedKLineData.slice(zoomRange.startIndex, zoomRange.endIndex + 1);
  }, [processedKLineData, zoomRange]);

  // Initialize Zoom
  useEffect(() => {
    if (chartType !== ChartType.Intraday && processedKLineData.length > 0) {
      const end = processedKLineData.length - 1;
      const start = Math.max(0, end - 60); // Default show last 60 candles
      setZoomRange({ startIndex: start, endIndex: end });
    } else {
      setZoomRange(null);
    }
  }, [processedKLineData, chartType]);

  // Handle Mouse Wheel Zoom
  useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || chartType === ChartType.Intraday) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();

      setZoomRange((prev) => {
        if (!prev) return null;
        const total = processedKLineData.length;
        const { startIndex, endIndex } = prev;
        const currentRange = endIndex - startIndex;

        // Dynamic zoom speed
        let step = Math.ceil(currentRange * 0.1);
        if (step < 1) step = 1;

        let newStart = startIndex;
        let newEnd = endIndex;

        if (e.deltaY < 0) {
          // Zoom In
          newStart += step;
          newEnd -= step;
        } else {
          // Zoom Out
          newStart -= step;
          newEnd += step;
        }

        const MIN_BARS = 10;
        if (newEnd - newStart < MIN_BARS) return prev;
        if (newStart < 0) newStart = 0;
        if (newEnd >= total) newEnd = total - 1;
        if (newStart >= newEnd) return prev;

        return { startIndex: newStart, endIndex: newEnd };
      });
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [chartType, processedKLineData]);


  return (
    <div className="flex flex-col h-full bg-background relative z-10 transition-colors">

      {/* Header Area */}
      <div className="px-4 py-3 flex items-center gap-4 relative">
        <Button
          variant="ghost"
          size="icon"
          onClick={onBack}
          className="h-8 w-8 rounded-full"
        >
          <ArrowLeft size={18} strokeWidth={2.5} />
        </Button>

        <div className="flex-1">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-lg font-bold text-foreground leading-none">{stock.name}</h2>
              <div className={`flex items-baseline gap-2 mt-1 ${isUp ? 'text-red-500 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                <span className="text-2xl font-mono font-bold tracking-tight">{stock.price ? formatDisplayPrice(stock.price) : '--'}</span>
                <div className="flex items-center text-xs font-bold">
                  <span className="opacity-70 mr-1 text-[10px] font-normal text-muted-foreground">幅:</span>
                  <span>{stock.percent && stock.percent > 0 ? '+' : ''}{stock.percent?.toFixed(2)}%</span>
                </div>
              </div>
            </div>

            {/* Detailed Indicators Grid */}
            <div className="grid grid-cols-3 gap-x-4 gap-y-1 text-[10px] text-right">
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">昨收</span>
                <span className="font-mono">{stock.preClose ? formatDisplayPrice(stock.preClose) : '--'}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">今开</span>
                <span className={cn("font-mono", stock.open && stock.preClose ? (stock.open > stock.preClose ? 'text-red-500' : (stock.open < stock.preClose ? 'text-green-500' : '')) : '')}>
                  {stock.open ? formatDisplayPrice(stock.open) : '--'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">最高</span>
                <span className={cn("font-mono", stock.high && stock.preClose ? (stock.high > stock.preClose ? 'text-red-500' : (stock.high < stock.preClose ? 'text-green-500' : '')) : '')}>
                  {stock.high ? formatDisplayPrice(stock.high) : '--'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">最低</span>
                <span className={cn("font-mono", stock.low && stock.preClose ? (stock.low > stock.preClose ? 'text-red-500' : (stock.low < stock.preClose ? 'text-green-500' : '')) : '')}>
                  {stock.low ? formatDisplayPrice(stock.low) : '--'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">振幅</span>
                <span className="font-mono">
                  {stock.high && stock.low && stock.preClose
                    ? ((stock.high - stock.low) / stock.preClose * 100).toFixed(2) + '%'
                    : '--'}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-muted-foreground scale-90 origin-right">均价</span>
                <span className="font-mono text-yellow-500">
                  {intradayData.length > 0 && intradayData[intradayData.length - 1]?.avg
                    ? formatDisplayPrice(intradayData[intradayData.length - 1].avg!)
                    : '--'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="px-4 mb-2">
        <div className="flex bg-muted p-1 rounded-full relative isolate border border-transparent">
          {tabs.map((tab) => (
            <button
              key={tab.type}
              className={cn(
                "flex-1 flex items-center justify-center py-1.5 text-xs font-medium rounded-full transition-all z-10",
                chartType === tab.type
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
              onClick={() => setChartType(tab.type)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Canvas */}
      <div
        className="flex-1 w-full min-h-[200px] min-w-0 relative cursor-pointer active:cursor-grabbing"
        ref={chartContainerRef}
        onClick={() => setShowMA(!showMA)}
      >
        <div className="absolute inset-x-0 bottom-0 top-0 bg-gradient-to-t from-primary/5 to-transparent pointer-events-none" />

        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-sm z-20">
            <Loader2 className="animate-spin text-primary" size={32} />
          </div>
        )}

        {!loading && error && (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted-foreground opacity-70">
            <AlertCircle size={24} className="mb-2" />
            <span className="text-sm">{error}</span>
          </div>
        )}

        {!error && (
          <ResponsiveContainer width="100%" height="100%">
            {chartType === ChartType.Intraday ? (
              <ComposedChart data={fullDayIntradayData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={areaGradientStart} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={areaGradientStart} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="time"
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={30}
                  dy={5}
                />
                <YAxis
                  domain={getDomain}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickCount={5}
                  width={45}
                  tickFormatter={formatAxisPrice}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={getDomain}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickCount={5}
                  width={45}
                  tickFormatter={formatPercentAxis}
                />
                <Tooltip
                  content={<CustomIntradayTooltip priceFormatter={formatDisplayPrice} />}
                  contentStyle={{
                    backgroundColor: tooltipBg,
                    border: 'none',
                    borderRadius: '12px',
                    fontSize: '12px',
                    color: tooltipText,
                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)',
                    padding: '8px 12px'
                  }}
                  itemStyle={{ color: tooltipText, fontWeight: 600 }}
                  labelStyle={{ color: axisColor, marginBottom: '4px' }}
                />
                {stock.preClose && (
                  <ReferenceLine y={stock.preClose} stroke={gridColor} strokeDasharray="3 3" />
                )}
                <ReferenceLine x="11:30" stroke={gridColor} strokeDasharray="3 3" />
                <Area
                  type="monotone"
                  dataKey="price"
                  stroke={trendColor}
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#colorPrice)"
                  animationDuration={500}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="avg"
                  stroke="#eab308"
                  strokeWidth={1.5}
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="price"
                  stroke="none"
                  dot={false}
                  activeDot={false}
                  isAnimationActive={false}
                />
              </ComposedChart>
            ) : (
              <ComposedChart data={visibleKLineData} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  interval="preserveStartEnd"
                  minTickGap={30}
                  dy={5}
                />
                <YAxis
                  domain={['auto', 'auto']}
                  tick={{ fontSize: 10, fill: axisColor }}
                  axisLine={false}
                  tickLine={false}
                  tickCount={5}
                  width={45}
                  tickFormatter={formatAxisPrice}
                />
                <Tooltip
                  content={<CustomKLineTooltip priceFormatter={formatDisplayPrice} showMA={showMA} />}
                  cursor={{ stroke: gridColor, strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                {/* Moving Averages */}
                {showMA && (
                  <>
                    <Line type="monotone" dataKey="ma5" stroke="#eab308" strokeWidth={1} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="ma10" stroke="#3b82f6" strokeWidth={1} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="ma20" stroke="#a855f7" strokeWidth={1} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="ma30" stroke="#22c55e" strokeWidth={1} dot={false} isAnimationActive={false} />
                    <Line type="monotone" dataKey="ma60" stroke="#94a3b8" strokeWidth={1} dot={false} isAnimationActive={false} />
                  </>
                )}
                <Bar
                  dataKey="wick"
                  shape={<CandleStickShape />}
                  isAnimationActive={false}
                />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
};

export default StockChart;
