import React, { useState, useMemo, useRef } from 'react';
import { Bar, Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend
} from 'chart.js';
import Card from './Card';
import { geometricPMF, geometricCDF, getGeometricMaxK } from '../utils/mathUtils';
import { Info, HelpCircle, Eye, EyeOff } from 'lucide-react';

// 註冊 Chart.js 組件
ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Filler,
  Title,
  Tooltip,
  Legend
);

export default function GeometricModule() {
  const [p, setP] = useState(0.2);
  const [activeTab, setActiveTab] = useState('side-by-side');

  // 控制圖表高亮狀態
  const [highlightExpected, setHighlightExpected] = useState(true);
  const [highlightStdDev, setHighlightStdDev] = useState(false);
  const [highlightMode, setHighlightMode] = useState(true);

  // 1. 計算最大試驗次數 k_max (累積機率達 99% 或上限 150)
  const kMax = useMemo(() => {
    return getGeometricMaxK(p);
  }, [p]);

  // 2. 計算期望值 E(X) = 1 / p
  const expectedValue = useMemo(() => {
    return Math.round((1 / p) * 10000) / 10000;
  }, [p]);

  // 3. 計算變異數 Var(X) = (1 - p) / p^2
  const variance = useMemo(() => {
    return Math.round(((1 - p) / (p * p)) * 10000) / 10000;
  }, [p]);

  // 4. 計算標準差 σ = sqrt(Var(X))
  const stdDev = useMemo(() => {
    return Math.round(Math.sqrt((1 - p) / (p * p)) * 10000) / 10000;
  }, [p]);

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

  // 5. 準備 PMF 與 CDF 的數據與標籤
  const { labels, pmfData, backgroundColors, borderColors, cdfData } = useMemo(() => {
    const tempLabels = [];
    const tempPmf = [];
    const tempBg = [];
    const tempBorder = [];
    const tempCdf = [];

    for (let k = 1; k <= kMax; k++) {
      tempLabels.push(k.toString());
      tempPmf.push(geometricPMF(k, p));
      tempCdf.push(geometricCDF(k, p));

      // 幾何分布的眾數永遠是 k = 1
      const isMode = k === 1;
      if (isMode && highlightMode) {
        tempBg.push('rgba(245, 158, 11, 0.85)'); // Amber 500
        tempBorder.push('rgb(245, 158, 11)');
      } else {
        tempBg.push('rgba(99, 102, 241, 0.45)'); // Indigo 500
        tempBorder.push('rgba(99, 102, 241, 0.9)');
      }
    }

    return {
      labels: tempLabels,
      pmfData: tempPmf,
      backgroundColors: tempBg,
      borderColors: tempBorder,
      cdfData: tempCdf
    };
  }, [p, kMax, highlightMode]);

  // 6. PMF 圖表資料
  const pmfChartData = {
    labels,
    datasets: [
      {
        label: 'PMF P(X = k)',
        data: pmfData,
        backgroundColor: backgroundColors,
        borderColor: borderColors,
        borderWidth: 1.5,
        borderRadius: 4,
        hoverBackgroundColor: backgroundColors.map(color =>
          color.replace('0.45', '0.75').replace('0.85', '0.95')
        )
      }
    ]
  };

  // 7. CDF 圖表資料
  const cdfChartData = {
    labels,
    datasets: [
      {
        label: 'CDF P(X <= k)',
        data: cdfData,
        backgroundColor: 'rgba(192, 132, 252, 0.15)', // Purple 400
        borderColor: 'rgba(192, 132, 252, 0.85)',
        borderWidth: 2,
        fill: true,
        tension: 0.3,
        pointBackgroundColor: (context) => {
          const index = context.dataIndex;
          if (index === 0 && highlightMode) return 'rgba(245, 158, 11, 1)';
          return 'rgba(192, 132, 252, 1)';
        },
        pointBorderColor: (context) => {
          const index = context.dataIndex;
          if (index === 0 && highlightMode) return 'rgb(245, 158, 11)';
          return 'rgba(192, 132, 252, 1)';
        },
        pointHoverRadius: 6,
        pointRadius: kMax > 50 ? 0 : 3
      }
    ]
  };

  // 8. 自訂輔助線與範圍插件 (藉由 stateRef.current 讀取最新狀態)
  const customPlugin = useMemo(() => {
    return {
      id: 'geometricHighlights',
      afterDraw: (chart) => {
        const { ctx, chartArea: { top, bottom, left, right }, scales: { x } } = chart;

        // 讀取最新狀態
        const { highlightExpected, highlightStdDev, expectedValue, stdDev } = stateRef.current;

        // 安全檢查
        if (!x || !x.ticks || x.ticks.length === 0) return;

        ctx.save();

        const getPixelForNumericValue = (xScale, val) => {
          const index = val - 1;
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

        // A. 繪製標準差範圍 (±1σ)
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

            ctx.fillStyle = 'rgba(192, 132, 252, 0.95)';
            ctx.font = 'bold 10px Outfit, "Noto Sans TC", sans-serif';
            ctx.textAlign = 'center';
            ctx.setLineDash([]);
            ctx.fillText('±1σ 標準差範圍', (xStartPix + xEndPix) / 2, top + 24);
          }
        }

        // B. 繪製期望值 E(X) 綠色虛線
        if (highlightExpected) {
          const xPix = getPixelForNumericValue(x, expectedValue);
          if (xPix >= left && xPix <= right) {
            ctx.strokeStyle = '#10b981'; // Emerald 500
            ctx.lineWidth = 2.5;
            ctx.setLineDash([6, 4]);

            ctx.beginPath();
            ctx.moveTo(xPix, top);
            ctx.lineTo(xPix, bottom);
            ctx.stroke();

            ctx.fillStyle = '#6ee7b7'; // Emerald 300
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

  // 9. 通用圖表軸配置
  const getChartOptions = (titleText, isCdf = false) => ({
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
          title: (context) => `試驗次數 k = ${context[0].label}`,
          label: (context) => {
            const val = context.raw;
            const percentage = (val * 100).toFixed(4);
            const isMode = parseInt(context.label) === 1;
            if (isCdf) {
              return [
                `累積機率: ${val.toFixed(6)}`,
                `累積百分比: ${percentage}%`,
                isMode && highlightMode ? '★ 此點為眾數 (已高亮)' : ''
              ].filter(Boolean);
            } else {
              return [
                `單點機率: ${val.toFixed(6)}`,
                `成功百分比: ${percentage}%`,
                isMode && highlightMode ? '★ 此點為眾數 (已高亮)' : ''
              ].filter(Boolean);
            }
          }
        }
      }
    },
    scales: {
      x: {
        ticks: {
          autoSkip: false,
          maxRotation: kMax > 40 ? 90 : 45,
          minRotation: kMax > 40 ? 90 : 45,
          color: '#94a3b8',
          font: {
            size: kMax > 50 ? 9 : 11,
            family: 'Outfit, sans-serif'
          }
        },
        grid: {
          color: 'rgba(255, 255, 255, 0.03)'
        }
      },
      y: {
        beginAtZero: true,
        max: isCdf ? 1.05 : undefined,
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
  });

  const minChartWidth = useMemo(() => {
    const calculated = kMax * 26;
    return calculated > 550 ? `${calculated}px` : '100%';
  }, [kMax]);

  return (
    <div className="space-y-6">
      {/* 標題與簡介 */}
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center gap-2">
          幾何分布 <span className="text-lg font-normal text-slate-400 font-mono">(Geometric Distribution)</span>
        </h2>
        <p className="text-slate-400 max-w-3xl leading-relaxed text-sm">
          幾何分布描述在重複白努利試驗中，<strong className="font-semibold text-slate-100">為了得到第一次成功所需要進行的試驗次數 X</strong>。每次試驗成功的機率為 <strong className="font-semibold text-slate-100">p</strong>。下方指標卡片可<strong className="font-semibold text-slate-100">點擊切換</strong>圖表上的高亮輔助線與區間。
        </p>
      </div>

      {/* 控制與統計面板 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 控制面板 */}
        <Card className="lg:col-span-1 flex flex-col justify-between space-y-6">
          <div>
            <h3 className="text-lg font-bold text-slate-200 border-b border-slate-800 pb-3 mb-5 flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></span>
              參數設定
            </h3>

            {/* 成功機率 p */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-sm font-semibold text-slate-300 flex items-center gap-1.5">
                  單次成功機率 <code className="text-xs bg-slate-800/80 px-1.5 py-0.5 rounded text-emerald-300 font-mono">p</code>
                </label>
                <span className="text-emerald-400 font-bold font-mono text-base">{p.toFixed(2)}</span>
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
          <div className="p-4 bg-slate-950/50 rounded-xl border border-slate-900 text-xs text-slate-400 space-y-3">
            <div>
              <p className="font-semibold text-slate-300 flex items-center gap-1.5 mb-1">
                <HelpCircle className="h-3.5 w-3.5 text-emerald-400" />
                機率質量函數 PMF
              </p>
              <div className="font-mono bg-slate-900/60 p-2 rounded text-slate-300 overflow-x-auto">
                P(X = k) = (1-p)<sup>k-1</sup> · p
              </div>
            </div>
          </div>
        </Card>

        {/* 數值資訊卡 (可點擊，調大說明字體) */}
        <Card className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-4" hoverEffect={false}>

          {/* E(X) 期望值卡片 */}
          <button
            onClick={() => setHighlightExpected(!highlightExpected)}
            className={`flex flex-col justify-between p-5 rounded-2xl border text-left relative overflow-hidden group transition-all duration-300 focus:outline-none cursor-pointer select-none ${highlightExpected
                ? 'bg-emerald-950/20 border-emerald-500/80 shadow-[0_0_15px_rgba(16,185,129,0.15)]'
                : 'bg-slate-900/10 border-slate-800/80 opacity-60 hover:opacity-85'
              }`}
          >
            <div className="absolute -right-6 -bottom-6 text-emerald-900/10 font-bold text-7xl font-mono select-none pointer-events-none group-hover:scale-110 transition-transform duration-300">
              E
            </div>
            <div className="flex justify-between items-start w-full">
              <span className="text-xs font-bold text-emerald-400 tracking-wider uppercase">期望值 Expected Value</span>
              {highlightExpected ? (
                <Eye className="h-4 w-4 text-emerald-400 animate-pulse" />
              ) : (
                <EyeOff className="h-4 w-4 text-slate-600" />
              )}
            </div>
            <h4 className="text-3xl font-extrabold text-slate-100 font-mono mt-2">{expectedValue} <span className="text-sm font-normal text-slate-400">次</span></h4>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 w-full flex justify-between items-center">
              <span className="text-sm font-bold text-slate-300 font-mono">E(X) = 1 / p</span>
              <span className="text-xs font-semibold text-emerald-300 bg-emerald-950/60 px-2 py-0.5 rounded-md border border-emerald-500/20">
                點擊高亮線
              </span>
            </div>
          </button>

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
                點擊高亮範圍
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
            <h4 className="text-3xl font-extrabold text-amber-300 font-mono mt-2">1 <span className="text-sm font-normal text-slate-400">次</span></h4>
            <div className="mt-5 pt-3.5 border-t border-slate-900/80 w-full flex justify-between items-center">
              <span className="text-sm font-bold text-slate-300 font-mono">首項恆為最大值</span>
              <span className="text-xs font-semibold text-amber-300 bg-amber-950/60 px-2 py-0.5 rounded-md border border-amber-500/20">
                點擊高亮首項
              </span>
            </div>
          </button>

        </Card>
      </div>

      {/* 圖表選單與顯示區 */}
      <Card className="p-6 relative overflow-hidden" hoverEffect={false}>
        {/* 控制切換圖表分頁 */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-6 space-y-3 sm:space-y-0">
          <div className="flex flex-col space-y-1">
            <span className="text-sm font-bold text-slate-200">幾何分布圖表</span>
            <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500">
              {highlightExpected && (
                <span className="flex items-center gap-1">
                  <span className="inline-block w-3 h-0.5 border-t border-dashed border-emerald-400"></span> 期望值
                </span>
              )}
              {highlightStdDev && (
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 bg-purple-500/16 border border-purple-500/50 rounded-sm"></span> ±1σ 標準差
                </span>
              )}
              {highlightMode && (
                <span className="flex items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 bg-amber-500/85 border border-amber-500 rounded-sm"></span> 眾數高亮
                </span>
              )}
            </div>
          </div>
          <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-900">
            <button
              onClick={() => setActiveTab('side-by-side')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${activeTab === 'side-by-side'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              並列顯示
            </button>
            <button
              onClick={() => setActiveTab('pmf')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${activeTab === 'pmf'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              僅看 PMF
            </button>
            <button
              onClick={() => setActiveTab('cdf')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${activeTab === 'cdf'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
                }`}
            >
              僅看 CDF
            </button>
          </div>
        </div>

        {/* 圖表呈現區 */}
        {activeTab === 'side-by-side' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* PMF */}
            <div className="space-y-3">
              <div className="flex justify-between items-center px-1">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">PMF: 首次成功的試驗次數機率</span>
                <span className="text-[10px] text-slate-500 font-mono">P(X = k)</span>
              </div>
              <div className="chart-scroll-container pb-2">
                <div style={{ width: minChartWidth, height: '300px' }}>
                  <Bar data={pmfChartData} options={getChartOptions('機率質量函數 PMF', false)} plugins={[customPlugin]} />
                </div>
              </div>
            </div>

            {/* CDF */}
            <div className="space-y-3">
              <div className="flex justify-between items-center px-1">
                <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">CDF: 前 k 次中至少成功一次的機率</span>
                <span className="text-[10px] text-slate-500 font-mono">P(X ≤ k)</span>
              </div>
              <div className="chart-scroll-container pb-2">
                <div style={{ width: minChartWidth, height: '300px' }}>
                  <Line data={cdfChartData} options={getChartOptions('累積分配函數 CDF', true)} plugins={[customPlugin]} />
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'pmf' ? (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1">
              <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">PMF: 首次成功的試驗次數機率</span>
              <span className="text-[10px] text-slate-500 font-mono">P(X = k)</span>
            </div>
            <div className="chart-scroll-container pb-2">
              <div style={{ width: minChartWidth, height: '350px' }}>
                <Bar data={pmfChartData} options={getChartOptions('機率質量函數 PMF', false)} plugins={[customPlugin]} />
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex justify-between items-center px-1">
              <span className="text-xs font-bold text-purple-400 uppercase tracking-wider">CDF: 前 k 次中至少成功一次的機率</span>
              <span className="text-[10px] text-slate-500 font-mono">P(X ≤ k)</span>
            </div>
            <div className="chart-scroll-container pb-2">
              <div style={{ width: minChartWidth, height: '350px' }}>
                <Line data={cdfChartData} options={getChartOptions('累積分配函數 CDF', true)} plugins={[customPlugin]} />
              </div>
            </div>
          </div>
        )}

        {/* 行動端滾動提示 */}
        {minChartWidth !== '100%' && (
          <div className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-500 md:hidden animate-pulse">
            <Info className="h-3.5 w-3.5 text-emerald-400" />
            <span>橫軸整數刻度已全部強制展開，可左右滑動查看完整圖表</span>
          </div>
        )}
      </Card>
    </div>
  );
}
