import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import Card from './Card';
import { binomialPMF, binomialTestPValue } from '../utils/mathUtils';
import { Info, HelpCircle, Eye, EyeOff, ShieldAlert, CheckCircle, Scale } from 'lucide-react';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function TestingModule() {
  // 1. 檢定參數
  const [n, setN] = useState(50);
  const [p0, setP0] = useState(0.5);
  const [x, setX] = useState(32);
  const [alpha, setAlpha] = useState(0.05);

  // 2. 檢定方向模式：'custom' (自訂檢定類型) | 'bound' (依宣稱類型綁定)
  const [directionMode, setDirectionMode] = useState('custom');
  const [customTail, setCustomTail] = useState('two');
  const [boundClaim, setBoundClaim] = useState('equal');

  // 3. 圖表顯示開關
  const [highlightRejection, setHighlightRejection] = useState(true);
  const [highlightObserved, setHighlightObserved] = useState(true);
  const [highlightExpected, setHighlightExpected] = useState(true);

  // 當 n 變小時，確保觀察值 x 不會大於 n
  useEffect(() => {
    if (x > n) {
      setX(n);
    }
  }, [n, x]);

  // 4. 解析當前檢定類型與假設說明
  const { tailType, h0Text, h1Text, claimText } = useMemo(() => {
    if (directionMode === 'custom') {
      const tails = {
        two: { type: 'two', h0: `p = ${p0}`, h1: `p ≠ ${p0}`, claim: `宣稱機率等於 ${p0}` },
        right: { type: 'right', h0: `p ≤ ${p0}`, h1: `p > ${p0}`, claim: `宣稱機率小於或等於 ${p0} (檢定是否顯著大於)` },
        left: { type: 'left', h0: `p ≥ ${p0}`, h1: `p < ${p0}`, claim: `宣稱機率大於或等於 ${p0} (檢定是否顯著小於)` }
      };
      const sel = tails[customTail];
      return {
        tailType: sel.type,
        h0Text: sel.h0,
        h1Text: sel.h1,
        claimText: sel.claim
      };
    } else {
      if (boundClaim === 'equal') {
        return {
          tailType: 'two',
          h0Text: `p = ${p0}`,
          h1Text: `p ≠ ${p0}`,
          claimText: `宣稱成功率「恰好等於」 ${p0}`
        };
      } else if (boundClaim === 'at-least') {
        return {
          tailType: 'left',
          h0Text: `p ≥ ${p0}`,
          h1Text: `p < ${p0}`,
          claimText: `宣稱成功率「至少有」 ${p0}`
        };
      } else {
        return {
          tailType: 'right',
          h0Text: `p ≤ ${p0}`,
          h1Text: `p > ${p0}`,
          claimText: `宣稱成功率「最多只有」 ${p0}`
        };
      }
    }
  }, [directionMode, customTail, boundClaim, p0]);

  // 5. 計算期望值與 p-value
  const expectedValue = useMemo(() => {
    return Math.round(n * p0 * 100) / 100;
  }, [n, p0]);

  const pValue = useMemo(() => {
    return binomialTestPValue(n, x, p0, tailType);
  }, [n, x, p0, tailType]);

  // 檢定判定結果
  const isRejected = pValue < alpha;

  // 使用 Ref 儲存最新的高亮狀態與計算數值，以防止 Chart.js 插件內部產生閉包快照問題
  const stateRef = useRef({
    highlightExpected,
    expectedValue
  });

  // 每次 render 時更新 Ref 數值
  stateRef.current = {
    highlightExpected,
    expectedValue
  };

  // 6. 圖表 PMF 資料與顏色配置
  const { labels, pmfData, backgroundColors, borderColors } = useMemo(() => {
    const tempLabels = [];
    const tempPmf = [];
    const tempBg = [];
    const tempBorder = [];

    for (let k = 0; k <= n; k++) {
      tempLabels.push(k.toString());
      tempPmf.push(binomialPMF(n, k, p0));

      const isRejection = highlightRejection && (binomialTestPValue(n, k, p0, tailType) < alpha);
      const isObserved = highlightObserved && (k === x);

      if (isObserved) {
        tempBg.push('rgba(56, 189, 248, 0.9)'); // Cyan 400
        tempBorder.push('rgb(56, 189, 248)');
      } else if (isRejection) {
        tempBg.push('rgba(244, 63, 94, 0.7)'); // Rose 500
        tempBorder.push('rgb(244, 63, 94)');
      } else {
        tempBg.push('rgba(99, 102, 241, 0.25)'); // Indigo 500
        tempBorder.push('rgba(99, 102, 241, 0.6)');
      }
    }

    return {
      labels: tempLabels,
      pmfData: tempPmf,
      backgroundColors: tempBg,
      borderColors: tempBorder
    };
  }, [n, p0, x, tailType, alpha, highlightRejection, highlightObserved]);

  // 7. 自訂 Chart.js 期望值參考線插件 (藉由 stateRef.current 讀取最新狀態)
  const customPlugin = useMemo(() => {
    return {
      id: 'testingHighlights',
      afterDraw: (chart) => {
        // 讀取最新狀態
        const { highlightExpected, expectedValue } = stateRef.current;
        
        if (!highlightExpected) return;
        
        const { ctx, chartArea: { top, bottom, left, right }, scales: { x: xScale } } = chart;
        
        if (!xScale || !xScale.ticks || xScale.ticks.length === 0) return;
        
        ctx.save();

        const getPixelForNumericValue = (scale, val) => {
          const index = val;
          if (index < 0) return scale.left;
          const maxIndex = scale.ticks.length - 1;
          if (index > maxIndex) return scale.right;
          
          const indexFloor = Math.floor(index);
          const indexCeil = Math.ceil(index);
          if (indexFloor === indexCeil) {
            return scale.getPixelForTick(indexFloor);
          }
          const pixFloor = scale.getPixelForTick(indexFloor);
          const pixCeil = scale.getPixelForTick(indexCeil);
          return pixFloor + (pixCeil - pixFloor) * (index - indexFloor);
        };

        const xPix = getPixelForNumericValue(xScale, expectedValue);
        if (xPix >= left && xPix <= right) {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)'; // White dashed line
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          
          ctx.beginPath();
          ctx.moveTo(xPix, top);
          ctx.lineTo(xPix, bottom);
          ctx.stroke();
          
          ctx.fillStyle = '#cbd5e1'; // Slate 300
          ctx.font = 'bold 10px Outfit, "Noto Sans TC", sans-serif';
          ctx.textAlign = 'center';
          ctx.setLineDash([]);
          ctx.fillText(`H₀ 期望值: ${expectedValue}`, xPix, top + 10);
        }
        ctx.restore();
      }
    };
  }, []); // 保持唯一實例，解決閉包不同步

  // 8. 圖表選項
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          title: (context) => `成功次數 k = ${context[0].label}`,
          label: (context) => {
            const val = context.raw;
            const percentage = (val * 100).toFixed(4);
            const k = parseInt(context.label);
            const isRej = binomialTestPValue(n, k, p0, tailType) < alpha;
            const isObs = k === x;
            return [
              `在 H0 下機率: ${val.toFixed(6)}`,
              `機率百分比: ${percentage}%`,
              isObs ? '★ 實際觀察成功點' : '',
              isRej ? '⚠ 屬於拒絕域 (機率過低)' : ''
            ].filter(Boolean);
          }
        }
      }
    },
    scales: {
      x: {
        ticks: {
          autoSkip: false,
          maxRotation: n > 40 ? 90 : 45,
          minRotation: n > 40 ? 90 : 45,
          color: '#94a3b8',
          font: {
            size: n > 50 ? 9 : 11,
            family: 'Outfit, sans-serif'
          }
        },
        grid: { color: 'rgba(255, 255, 255, 0.03)' }
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: '#94a3b8',
          font: { family: 'Outfit, sans-serif' },
          callback: (value) => value.toFixed(3)
        },
        grid: { color: 'rgba(255, 255, 255, 0.05)' }
      }
    }
  };

  const chartData = {
    labels,
    datasets: [
      {
        label: '機率密度',
        data: pmfData,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1.5,
        borderRadius: 4
      }
    ]
  };

  const minChartWidth = useMemo(() => {
    const calculated = (n + 1) * 26;
    return calculated > 600 ? `${calculated}px` : '100%';
  }, [n]);

  return (
    <div className="space-y-6">
      {/* 標題與簡介 */}
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center gap-2">
          合理性假設檢定 <span className="text-lg font-normal text-slate-400 font-mono">(Hypothesis Reasonableness Test)</span>
        </h2>
        <p className="text-slate-400 max-w-3xl leading-relaxed text-sm">
          使用<strong className="font-semibold text-slate-100">二項分布精確檢定 (Exact Binomial Test)</strong> 檢驗某個「宣稱的成功機率」是否符合實際觀察。如果觀察到的結果落在極端機率區域（拒絕域），我們將推翻其宣稱。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左側：控制面板 */}
        <div className="lg:col-span-1 space-y-6">
          <Card className="space-y-5">
            <h3 className="text-base font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center gap-2">
              <Scale className="h-4 w-4 text-indigo-400" />
              檢定參數配置
            </h3>

            {/* 檢定方向模式切換 */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400">檢定方向模式</label>
              <div className="flex bg-slate-950 p-1 rounded-lg border border-slate-900">
                <button
                  onClick={() => setDirectionMode('custom')}
                  className={`flex-1 py-1 rounded text-xs font-semibold transition-all duration-200 ${
                    directionMode === 'custom' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  自訂檢定方向
                </button>
                <button
                  onClick={() => setDirectionMode('bound')}
                  className={`flex-1 py-1 rounded text-xs font-semibold transition-all duration-200 ${
                    directionMode === 'bound' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  依宣稱類型綁定
                </button>
              </div>
            </div>

            {/* 具體檢定類型選擇 */}
            {directionMode === 'custom' ? (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400">自訂對立假設 H₁ 方向</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    onClick={() => setCustomTail('two')}
                    className={`py-1.5 rounded text-xs font-semibold border transition-all duration-200 cursor-pointer ${
                      customTail === 'two' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    雙尾 (≠)
                  </button>
                  <button
                    onClick={() => setCustomTail('right')}
                    className={`py-1.5 rounded text-xs font-semibold border transition-all duration-200 cursor-pointer ${
                      customTail === 'right' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    右尾 (&gt;)
                  </button>
                  <button
                    onClick={() => setCustomTail('left')}
                    className={`py-1.5 rounded text-xs font-semibold border transition-all duration-200 cursor-pointer ${
                      customTail === 'left' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    左尾 (&lt;)
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-400">宣稱聲明類型</label>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => setBoundClaim('equal')}
                    className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition-all duration-200 cursor-pointer ${
                      boundClaim === 'equal' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    💡 「成功率恰好等於」宣稱值 (雙尾)
                  </button>
                  <button
                    onClick={() => setBoundClaim('at-least')}
                    className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition-all duration-200 cursor-pointer ${
                      boundClaim === 'at-least' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    💡 「成功率至少有」宣稱值 (左尾檢定)
                  </button>
                  <button
                    onClick={() => setBoundClaim('at-most')}
                    className={`px-3 py-2 rounded-lg text-left text-xs font-medium border transition-all duration-200 cursor-pointer ${
                      boundClaim === 'at-most' ? 'bg-indigo-950/60 border-indigo-500 text-slate-100' : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    💡 「成功率最多只有」宣稱值 (右尾檢定)
                  </button>
                </div>
              </div>
            )}

            {/* 試驗次數 n */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>總試驗次數 n</span>
                <span className="text-indigo-400 font-mono">{n}</span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="1"
                value={n}
                onChange={(e) => setN(parseInt(e.target.value))}
                className="w-full h-1 bg-slate-800 appearance-none rounded cursor-pointer"
              />
            </div>

            {/* 宣稱成功率 p0 */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>宣稱成功率 p₀</span>
                <span className="text-indigo-400 font-mono">{p0.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.05"
                max="0.95"
                step="0.01"
                value={p0}
                onChange={(e) => setP0(parseFloat(e.target.value))}
                className="w-full h-1 bg-slate-800 appearance-none rounded cursor-pointer"
              />
            </div>

            {/* 實際觀察成功次數 x */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs font-semibold text-slate-300">
                <span>觀察成功次數 x</span>
                <span className="text-sky-400 font-bold font-mono">{x}</span>
              </div>
              <input
                type="range"
                min="0"
                max={n}
                step="1"
                value={x}
                onChange={(e) => setX(parseInt(e.target.value))}
                className="w-full h-1 bg-slate-800 appearance-none rounded cursor-pointer animate-pulse"
              />
            </div>

            {/* 顯著水準 alpha */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-400">顯著水準 α (Significance Level)</label>
              <div className="grid grid-cols-3 gap-2">
                {[0.01, 0.05, 0.10].map(val => (
                  <button
                    key={val}
                    onClick={() => setAlpha(val)}
                    className={`py-1 rounded text-xs font-mono font-bold border transition-all cursor-pointer ${
                      alpha === val ? 'bg-indigo-950/60 border-indigo-500 text-indigo-300' : 'bg-slate-950 border-slate-900 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {val.toFixed(2)}
                  </button>
                ))}
              </div>
            </div>
          </Card>
        </div>

        {/* 右側：檢定結果 Dashboard */}
        <div className="lg:col-span-2 space-y-6">
          {/* 結果看板 */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* 假設卡 */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-slate-400 block mb-1">檢定假設設定</span>
                <p className="text-xs text-slate-300 font-mono mt-1">
                  H₀ (宣稱): <span className="text-indigo-400 font-semibold">{h0Text}</span>
                </p>
                <p className="text-xs text-slate-300 font-mono mt-0.5">
                  H₁ (對立): <span className="text-indigo-400 font-semibold">{h1Text}</span>
                </p>
              </div>
              <p className="text-[10px] text-slate-500 mt-2 font-medium">宣稱背景: {claimText}</p>
            </div>

            {/* p-value 卡 (可點擊) */}
            <button
              onClick={() => setHighlightRejection(!highlightRejection)}
              className={`p-4 rounded-xl border text-left flex flex-col justify-between cursor-pointer select-none transition-all duration-300 ${
                highlightRejection 
                  ? 'bg-purple-950/15 border-purple-500/50' 
                  : 'bg-slate-900/30 border-slate-800/80 opacity-60 hover:opacity-90'
              }`}
            >
              <div className="flex justify-between items-center w-full">
                <span className="text-xs font-bold text-purple-400">檢定機率 p-value</span>
                {highlightRejection ? <Eye className="h-3.5 w-3.5 text-purple-400" /> : <EyeOff className="h-3.5 w-3.5 text-slate-600" />}
              </div>
              <h4 className="text-2xl font-extrabold font-mono text-slate-100 mt-1">{pValue.toFixed(6)}</h4>
              <p className="text-[10px] text-slate-500 mt-2">
                顯著水準 α: {alpha} (點擊高亮拒絕域)
              </p>
            </button>

            {/* 判定結果卡 */}
            <div className={`p-4 rounded-xl border flex flex-col justify-between relative overflow-hidden`}>
              <div className="absolute right-2 bottom-1 text-slate-800/10 pointer-events-none select-none">
                <ShieldAlert className="h-20 w-20 opacity-10" />
              </div>
              <span className="text-xs font-bold text-slate-400 block mb-1">合理性判定決策</span>
              <div className="flex items-center gap-1.5 mt-1">
                {isRejected ? (
                  <>
                    <ShieldAlert className="h-5 w-5 text-rose-500" />
                    <span className="text-base font-extrabold text-rose-400">拒絕宣稱 (顯著偏離)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle className="h-5 w-5 text-emerald-500" />
                    <span className="text-base font-extrabold text-emerald-400">接受宣稱 (符合預期)</span>
                  </>
                )}
              </div>
              <p className="text-[10px] text-slate-500 mt-2 leading-relaxed">
                {isRejected 
                  ? `p-value < ${alpha}，實際成功率與宣稱有顯著差異，宣稱不合理。` 
                  : `p-value ≥ ${alpha}，落入合理隨機誤差範圍，無足夠證據推翻宣稱。`}
              </p>
            </div>
          </div>

          {/* 圖表呈現 */}
          <Card className="p-6 relative overflow-hidden" hoverEffect={false}>
            {/* 控制開關 */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-5 space-y-3 sm:space-y-0">
              <span className="text-sm font-bold text-slate-200">二項分布機率圖 (以宣稱機率為基準)</span>
              
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setHighlightRejection(!highlightRejection)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs border font-medium cursor-pointer transition-colors ${
                    highlightRejection ? 'bg-rose-950/40 border-rose-500 text-rose-300' : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {highlightRejection ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  拒絕域高亮 (紅)
                </button>

                <button
                  onClick={() => setHighlightObserved(!highlightObserved)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs border font-medium cursor-pointer transition-colors ${
                    highlightObserved ? 'bg-sky-950/40 border-sky-500 text-sky-300' : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {highlightObserved ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  觀察點 (藍)
                </button>

                <button
                  onClick={() => setHighlightExpected(!highlightExpected)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs border font-medium cursor-pointer transition-colors ${
                    highlightExpected ? 'bg-slate-800 border-slate-600 text-slate-200' : 'bg-slate-900 border-slate-800 text-slate-500 hover:text-slate-300'
                  }`}
                >
                  {highlightExpected ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                  期望線
                </button>
              </div>
            </div>

            {/* 圖表 */}
            <div className="chart-scroll-container pb-2">
              <div style={{ width: minChartWidth, height: '320px' }}>
                <Bar data={chartData} options={chartOptions} plugins={[customPlugin]} />
              </div>
            </div>

            <div className="mt-4 p-4 bg-slate-950/50 rounded-xl border border-slate-900 text-xs text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-slate-300">
                <Info className="h-4 w-4 text-indigo-400" />
                什麼是拒絕域與顯著水準？
              </div>
              <p className="leading-relaxed">
                紅色的柱子代表「<strong className="font-bold text-slate-100">拒絕域 (Rejection Region)</strong>」。如果觀察成功的次數 <strong className="font-semibold text-slate-100">x</strong>（藍色柱子）落入了紅色的區域，代表在宣稱機率成立的假設下，發生該次數或更極端情況的機率小於顯著水準 <strong className="font-semibold text-slate-100">α</strong>（即 <strong className="font-semibold text-slate-100">p-value &lt; α</strong>），因此我們判定該宣稱<strong className="font-bold text-slate-100">不合理（拒絕宣稱）</strong>。
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
