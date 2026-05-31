import React, { useState, useMemo, useRef } from 'react';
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
import { binomialPMF } from '../utils/mathUtils';
import { Info, HelpCircle, Eye, EyeOff } from 'lucide-react';

// 註冊 Chart.js 組件
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

export default function BinomialModule() {
  const [n, setN] = useState(50);
  const [p, setP] = useState(0.5);

  // 控制圖表高亮狀態
  const [highlightExpected, setHighlightExpected] = useState(true);
  const [highlightStdDev, setHighlightStdDev] = useState(false);
  const [highlightMode, setHighlightMode] = useState(true);

  // 圖表 DOM 引用
  const chartContainerRef = useRef(null);

  // 1. 計算期望值 E(X) = n * p
  const expectedValue = useMemo(() => {
    return Math.round(n * p * 10000) / 10000;
  }, [n, p]);

  // 2. 計算變異數 Var(X) = n * p * (1 - p)
  const variance = useMemo(() => {
    return Math.round(n * p * (1 - p) * 10000) / 10000;
  }, [n, p]);

  // 3. 計算標準差 σ = sqrt(Var(X))
  const stdDev = useMemo(() => {
    return Math.round(Math.sqrt(n * p * (1 - p)) * 10000) / 10000;
  }, [n, p]);

  // 4. 計算眾數 (Mode)
  const modes = useMemo(() => {
    const lower = (n + 1) * p - 1;
    const upper = (n + 1) * p;
    const result = [];
    const eps = 1e-9;
    for (let k = 0; k <= n; k++) {
      if (k >= lower - eps && k <= upper + eps) {
        result.push(k);
      }
    }
    return result;
  }, [n, p]);

  // 使用 Ref 儲存最新的高亮狀態與計算數值，以防止 Chart.js 插件內部產生閉包快照問題
  const stateRef = useRef({
    highlightExpected,
    highlightStdDev,
    expectedValue,
    stdDev
  });

  // 每次 render 時更新 Ref 數值
  stateRef.current = {
    highlightExpected,
    highlightStdDev,
    expectedValue,
    stdDev
  };

  // 5. 計算 0 到 n 的所有 PMF 值與圖表顏色
  const { labels, pmfData, backgroundColors, borderColors } = useMemo(() => {
    const tempLabels = [];
    const tempPmf = [];
    const tempBg = [];
    const tempBorder = [];

    for (let k = 0; k <= n; k++) {
      tempLabels.push(k.toString());
      const prob = binomialPMF(n, k, p);
      tempPmf.push(prob);

      // 如果 k 是眾數且啟用眾數高亮，則高亮為金黃色；否則為一般藍紫色
      const isMode = modes.includes(k);
      if (isMode && highlightMode) {
        tempBg.push('rgba(245, 158, 11, 0.85)'); // Amber 500
        tempBorder.push('rgb(245, 158, 11)');
      } else {
        tempBg.push('rgba(99, 102, 241, 0.4)'); // Indigo 500
        tempBorder.push('rgba(99, 102, 241, 0.8)');
      }
    }

    return {
      labels: tempLabels,
      pmfData: tempPmf,
      backgroundColors: tempBg,
      borderColors: tempBorder
    };
  }, [n, p, modes, highlightMode]);

  // 6. 圖表資料配置
  const chartData = {
    labels,
    datasets: [
      {
        label: '機率 P(X = k)',
        data: pmfData,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1.5,
        borderRadius: 4,
        hoverBackgroundColor: backgroundColors.map(color =>
          color.replace('0.4', '0.75').replace('0.85', '0.95')
        )
      }
    ]
  };

  // 7. 自訂畫線與區間高亮插件 (藉由 stateRef.current 讀取最新狀態)
  const customPlugin = useMemo(() => {
    return {
      id: 'binomialHighlights',
      afterDraw: (chart) => {
        const { ctx, chartArea: { top, bottom, left, right }, scales: { x } } = chart;

        // 讀取最新狀態
        const { highlightExpected, highlightStdDev, expectedValue, stdDev } = stateRef.current;

        // 安全檢查
        if (!x || !x.ticks || x.ticks.length === 0) return;

        ctx.save();

        // 內插數值對應到像素座標的函數
        const getPixelForNumericValue = (xScale, val) => {
          const index = val;
          if (index < 0) return xScale.left;
          const maxIndex = xScale.ticks.length - 1;
          if (index > maxIndex) return xScale.right;

          const indexFloor = Math.floor(index);
          const indexCeil = Math.ceil(index);
          if (indexFloor === indexCeil) {
            return xScale.getPixelForTick(indexFloor);
          }
          const pixFloor = xScale.getPixelForTick(indexFloor);
          const pixCeil = xScale.getPixelForTick(indexCeil);
          return pixFloor + (pixCeil - pixFloor) * (index - indexFloor);
        };

        // A. 繪製標準差區間
        if (highlightStdDev && stdDev > 0) {
          const xStartVal = expectedValue - stdDev;
          const xEndVal = expectedValue + stdDev;

          const xStartPix = Math.max(left, getPixelForNumericValue(x, xStartVal));
          const xEndPix = Math.min(right, getPixelForNumericValue(x, xEndVal));

          if (xStartPix < xEndPix) {
            ctx.fillStyle = 'rgba(168, 85, 247, 0.16)';
            ctx.fillRect(xStartPix, top, xEndPix - xStartPix, bottom - top);

            ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.setLineDash([4, 4]);

            if (xStartPix > left) {
              ctx.beginPath();
              ctx.moveTo(xStartPix, top);
              ctx.lineTo(xStartPix, bottom);
              ctx.stroke();
            }

            if (xEndPix < right) {
              ctx.beginPath();
              ctx.moveTo(xEndPix, top);
              ctx.lineTo(xEndPix, bottom);
              ctx.stroke();
            }

            // 標示文字
            ctx.fillStyle = 'rgba(192, 132, 252, 0.95)';
            ctx.font = 'bold 10px Outfit, "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.setLineDash([]);
            ctx.fillText('±1σ 標準差範圍', (xStartPix + xEndPix) / 2, top + 24);
          }
        }

        // B. 繪製期望值虛線
        if (highlightExpected) {
          const xPix = getPixelForNumericValue(x, expectedValue);
          if (xPix >= left && xPix <= right) {
            ctx.strokeStyle = '#6366f1'; // Indigo 500
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);

            ctx.beginPath();
            ctx.moveTo(xPix, top);
            ctx.lineTo(xPix, bottom);
            ctx.stroke();

            // 標示文字
            ctx.fillStyle = '#a5b4fc'; // Indigo 300
            ctx.font = 'bold 11px Outfit, "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.setLineDash([]);
            ctx.fillText(`E(X) = ${expectedValue}`, xPix, top + 8);
          }
        }

        ctx.restore();
      }
    };
  }, []);

  // 8. 圖表選項配置
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false
      },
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
            const isMode = modes.includes(parseInt(context.label));
            return [
              `單點機率: ${val.toFixed(6)}`,
              `百分比值: ${percentage}%`,
              isMode && highlightMode ? '★ 此點為眾數 (已高亮)' : isMode ? '此點為眾數' : ''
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
        grid: {
          color: 'rgba(255, 255, 255, 0.03)',
          drawOnChartArea: true
        }
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: '#94a3b8',
          font: {
            family: 'Outfit, sans-serif'
          },
          callback: (value) => value.toFixed(3)
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.05)'
        }
      }
    }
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
          二項分布 <span className="text-lg font-normal text-slate-400 font-mono">(Binomial Distribution)</span>
        </h2>
        <p className="text-slate-400 max-w-3xl leading-relaxed text-sm">
          二項分布是用來描述在 <strong className="font-semibold text-slate-100">n 次獨立的白努利試驗</strong>中，<strong className="font-semibold text-slate-100">成功次數 X</strong> 的機率分佈。下方指標卡片可<strong className="font-semibold text-slate-100">點擊切換</strong>圖表上的高亮輔助線與區間。
        </p>
      </div>

      {/* 控制與資訊面板 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 控制面板 */}
        <Card className="lg:col-span-1 flex flex-col justify-between space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 mb-5 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse"></span>
              參數設定
            </h3>

            {/* 試驗次數 n */}
            <div className="space-y-2 mb-6">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-slate-300 flex items-center gap-1.5">
                  試驗次數 <code className="text-xs bg-slate-800/80 px-1.5 py-0.5 rounded text-indigo-300 font-mono">n</code>
                </label>
                <span className="text-indigo-400 font-bold font-mono text-base">{n}</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                step="1"
                value={n}
                onChange={(e) => setN(parseInt(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-800"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>1</span>
                <span>50</span>
                <span>100</span>
              </div>
            </div>

            {/* 成功機率 p */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-slate-300 flex items-center gap-1.5">
                  成功機率 <code className="text-xs bg-slate-800/80 px-1.5 py-0.5 rounded text-indigo-300 font-mono">p</code>
                </label>
                <span className="text-indigo-400 font-bold font-mono text-base">{p.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min="0.01"
                max="0.99"
                step="0.01"
                value={p}
                onChange={(e) => setP(parseFloat(e.target.value))}
                className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-slate-800"
              />
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>0.01</span>
                <span>0.50</span>
                <span>0.99</span>
              </div>
            </div>
          </div>

          {/* 公式小卡 */}
          <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-900 text-xs text-slate-400 space-y-2">
            <p className="font-semibold text-slate-300 flex items-center gap-1.5">
              <HelpCircle className="h-3.5 w-3.5 text-indigo-400" />
              機率公式 PMF
            </p>
            <div className="font-mono bg-slate-900/60 p-2 rounded text-slate-300 overflow-x-auto whitespace-nowrap">
              P(X = k) = C(n, k) · p<sup>k</sup> · (1-p)<sup>n-k</sup>
            </div>
          </div>
        </Card>

        {/* 數值資訊卡 (可點擊，調大說明的字體) */}
        <Card className="lg:col-span-2 grid grid-cols-2 gap-4" hoverEffect={false}>

          {/* E(X) 期望值卡片 */}
          <button
            onClick={() => setHighlightExpected(!highlightExpected)}
            className={`flex flex-col justify-between p-5 rounded-2xl border text-left relative overflow-hidden group transition-all duration-300 focus:outline-none cursor-pointer select-none ${highlightExpected
                ? 'bg-indigo-950/20 border-indigo-500/80 shadow-[0_0_15px_rgba(99,102,241,0.15)]'
                : 'bg-slate-900/10 border-slate-800/80 opacity-60 hover:opacity-85'
              }`}
          >
            <div className="absolute -right-6 -bottom-6 text-indigo-900/10 font-bold text-7xl font-mono select-none pointer-events-none group-hover:scale-110 transition-transform duration-300">
              E
            </div>
            <div className="flex justify-between items-start w-full">
              <span className="text-xs font-bold text-indigo-400 tracking-wider uppercase">期望值 Expected Value</span>
              {highlightExpected ? (
                <Eye className="h-4 w-4 text-indigo-400 animate-pulse" />
              ) : (
                <EyeOff className="h-4 w-4 text-slate-600" />
              )}
            </div>
            <h4 className="text-3xl font-extrabold text-slate-100 font-mono mt-2">{expectedValue}</h4>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 w-full flex justify-between items-center">
              <span className="text-sm font-bold text-slate-300 font-mono">E(X) = n · p</span>
              <span className="text-xs font-semibold text-indigo-300 bg-indigo-950/60 px-2 py-0.5 rounded-md border border-indigo-500/20">
                點擊圖表高亮
              </span>
            </div>
          </button>

          {/* Var(X) 變異數卡片 */}
          <div className="flex flex-col justify-between p-5 rounded-2xl bg-slate-900/20 border border-slate-800/80 shadow-sm relative overflow-hidden group">
            <div className="absolute -right-6 -bottom-6 text-purple-900/10 font-bold text-7xl font-mono select-none pointer-events-none group-hover:scale-110 transition-transform duration-300">
              Var
            </div>
            <div className="space-y-1">
              <span className="text-xs font-bold text-purple-400 tracking-wider uppercase">變異數 Variance</span>
              <h4 className="text-3xl font-extrabold text-slate-100 font-mono">{variance}</h4>
            </div>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 flex justify-between items-center w-full">
              <span className="text-sm font-bold text-slate-300 font-mono">Var(X) = n · p · (1-p)</span>
              <span className="text-xs font-semibold text-purple-300 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-500/20">
                數學理論值
              </span>
            </div>
          </div>

          {/* σ 標準差卡片 */}
          <button
            onClick={() => setHighlightStdDev(!highlightStdDev)}
            className={`flex flex-col justify-between p-5 rounded-2xl border text-left relative overflow-hidden group transition-all duration-300 focus:outline-none cursor-pointer select-none ${highlightStdDev
                ? 'bg-purple-950/20 border-purple-500/80 shadow-[0_0_15px_rgba(168,85,247,0.15)]'
                : 'bg-slate-900/10 border-slate-800/80 opacity-60 hover:opacity-85'
              }`}
          >
            <div className="absolute -right-6 -bottom-6 text-purple-900/10 font-bold text-7xl font-mono select-none pointer-events-none group-hover:scale-110 transition-transform duration-300">
              SD
            </div>
            <div className="flex justify-between items-start w-full">
              <span className="text-xs font-bold text-purple-400 tracking-wider uppercase">標準差 Std Dev</span>
              {highlightStdDev ? (
                <Eye className="h-4 w-4 text-purple-400 animate-pulse" />
              ) : (
                <EyeOff className="h-4 w-4 text-slate-600" />
              )}
            </div>
            <h4 className="text-3xl font-extrabold text-slate-100 font-mono mt-2">{stdDev}</h4>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 w-full flex justify-between items-center">
              <span className="text-sm font-bold text-slate-300 font-mono">σ = √Var(X)</span>
              <span className="text-xs font-semibold text-purple-300 bg-purple-950/60 px-2 py-0.5 rounded-md border border-purple-500/20">
                點擊高亮區間
              </span>
            </div>
          </button>

          {/* 眾數 Mode 卡片 */}
          <button
            onClick={() => setHighlightMode(!highlightMode)}
            className={`flex flex-col justify-between p-5 rounded-2xl border text-left relative overflow-hidden group transition-all duration-300 focus:outline-none cursor-pointer select-none ${highlightMode
                ? 'bg-amber-950/20 border-amber-500/80 shadow-[0_0_15px_rgba(245,158,11,0.15)]'
                : 'bg-slate-900/10 border-slate-800/80 opacity-60 hover:opacity-85'
              }`}
          >
            <div className="absolute -right-6 -bottom-6 text-amber-900/10 font-bold text-7xl font-mono select-none pointer-events-none group-hover:scale-110 transition-transform duration-300">
              Mode
            </div>
            <div className="flex justify-between items-start w-full">
              <span className="text-xs font-bold text-amber-400 tracking-wider uppercase">眾數 Mode</span>
              {highlightMode ? (
                <Eye className="h-4 w-4 text-amber-400 animate-pulse" />
              ) : (
                <EyeOff className="h-4 w-4 text-slate-600" />
              )}
            </div>
            <h4 className="text-3xl font-extrabold text-amber-300 font-mono mt-2">
              {modes.join(', ')}
            </h4>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 w-full flex justify-between items-center">
              <span className="text-sm font-bold text-slate-300 font-mono">
                {(lowerBound => Math.round(lowerBound * 10) / 10)((n + 1) * p - 1)} ≤ k ≤ {Math.round((n + 1) * p * 10) / 10}
              </span>
              <span className="text-xs font-semibold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-500/20">
                點擊高亮長條
              </span>
            </div>
          </button>

        </Card>
      </div>

      {/* 圖表視覺化面板 */}
      <Card className="p-6 relative overflow-hidden" hoverEffect={false}>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-6 space-y-3 sm:space-y-0">
          <div className="flex items-center space-x-2">
            <div className="h-3 w-3 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)]"></div>
            <span className="text-sm font-bold text-slate-200">機率質量函數 PMF 長條圖</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
            <span className="flex items-center gap-1">
              <span className="inline-block h-3 w-3 bg-indigo-500/40 border border-indigo-500/80 rounded-sm"></span>
              一般機率
            </span>
            <span className="flex items-center gap-1">
              <span className={`inline-block h-3 w-3 rounded-sm border ${highlightMode ? 'bg-amber-500/85 border-amber-500' : 'bg-indigo-500/40 border-indigo-500/80'}`}></span>
              眾數 {highlightMode ? '(已高亮)' : '(未高亮)'}
            </span>
            {highlightExpected && (
              <span className="flex items-center gap-1">
                <span className="inline-block w-4 h-0.5 border-t-2 border-dashed border-indigo-500"></span>
                期望值 E(X)
              </span>
            )}
            {highlightStdDev && (
              <span className="flex items-center gap-1">
                <span className="inline-block h-3 w-3 bg-purple-500/16 border border-purple-500/50 rounded-sm"></span>
                ±1σ 標準差範圍
              </span>
            )}
          </div>
        </div>

        {/* 圖表滾動容器 */}
        <div className="chart-scroll-container pb-2" ref={chartContainerRef}>
          <div style={{ width: minChartWidth, height: '350px' }}>
            <Bar data={chartData} options={chartOptions} plugins={[customPlugin]} />
          </div>
        </div>

        {/* 移動端提示 */}
        {minChartWidth !== '100%' && (
          <div className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-500 md:hidden animate-pulse">
            <Info className="h-3.5 w-3.5 text-indigo-400" />
            <span>橫軸整數刻度已全部強制展開，可左右滑動查看圖表完整範圍</span>
          </div>
        )}
      </Card>
    </div>
  );
}
