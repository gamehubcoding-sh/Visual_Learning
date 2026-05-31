import React, { useState, useMemo, useEffect } from 'react';
import { Line, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
} from 'chart.js';
import Card from './Card';
import { runStrategySimulation } from '../utils/mathUtils';
import { Play, Plus, Trash2, HelpCircle, ShieldAlert, Sparkles, RefreshCw } from 'lucide-react';

// 註冊 ChartJS 組件
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

// 產生唯一 ID
const generateId = () => Math.random().toString(36).substring(2, 9);

export default function StrategyModule() {
  // 1. 策略配置參數狀態
  const [startingCapital, setStartingCapital] = useState(1000);
  const [betSize, setBetSize] = useState(100);
  const [cap, setCap] = useState(2000);
  const [cycles, setCycles] = useState(100);

  // 2. 倍數與機率分布狀態 (預設值：0.1->40%, 0.3->30%, 0.8->15%, 2.5->10%, 4.0->5%)
  const [distribution, setDistribution] = useState([
    { id: generateId(), multiplier: 0.1, probability: 40 },
    { id: generateId(), multiplier: 0.3, probability: 30 },
    { id: generateId(), multiplier: 0.8, probability: 15 },
    { id: generateId(), multiplier: 2.5, probability: 10 },
    { id: generateId(), multiplier: 4.0, probability: 5 }
  ]);

  // 3. 模擬狀態
  const [simulationResult, setSimulationResult] = useState(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [chartTab, setChartTab] = useState('paths'); // 'paths' | 'performance' | 'distribution'
  const [seed, setSeed] = useState(0); // 用於強制重新運行模擬

  // 4. 計算機率總和
  const totalProbability = useMemo(() => {
    const sum = distribution.reduce((acc, item) => acc + (parseFloat(item.probability) || 0), 0);
    return Math.round(sum * 100) / 100;
  }, [distribution]);

  // 5. 新增一列分布
  const handleAddRow = () => {
    setDistribution([
      ...distribution,
      { id: generateId(), multiplier: 1.0, probability: 10 }
    ]);
  };

  // 6. 刪除一列分布
  const handleDeleteRow = (id) => {
    if (distribution.length <= 1) return; // 至少保留一列
    setDistribution(distribution.filter(item => item.id !== id));
  };

  // 7. 更新輸入格
  const handleUpdateRow = (id, field, value) => {
    setDistribution(
      distribution.map(item => {
        if (item.id === id) {
          const numValue = value === '' ? '' : parseFloat(value);
          return {
            ...item,
            [field]: isNaN(numValue) ? value : numValue
          };
        }
        return item;
      })
    );
  };

  // 8. 單輪理論期望值計算
  const theoreticalExpectedMultiplier = useMemo(() => {
    if (totalProbability === 0) return 0;
    const sum = distribution.reduce((acc, item) => {
      const mult = parseFloat(item.multiplier) || 0;
      const prob = parseFloat(item.probability) || 0;
      return acc + (mult * (prob / totalProbability));
    }, 0);
    return Math.round(sum * 10000) / 10000;
  }, [distribution, totalProbability]);

  // 9. 執行蒙地卡羅模擬
  const handleRunSimulation = () => {
    setIsSimulating(true);
    
    // 稍微延遲以顯示 loading 動態
    setTimeout(() => {
      const mults = distribution.map(d => parseFloat(d.multiplier) || 0);
      const probs = distribution.map(d => parseFloat(d.probability) || 0);
      
      const results = runStrategySimulation({
        multipliers: mults,
        probabilities: probs,
        startingCapital,
        betSize,
        cap,
        cycles,
        numSimulations: 5000
      });

      setSimulationResult(results);
      setIsSimulating(false);
    }, 150);
  };

  // 10. 初始化時或 Seed 改變時自動運行一次模擬
  useEffect(() => {
    handleRunSimulation();
  }, [startingCapital, betSize, cap, cycles, seed]);

  // 11. 圖表 A: 資金軌跡資料
  const pathsChartData = useMemo(() => {
    if (!simulationResult) return { labels: [], datasets: [] };
    const { samplePaths } = simulationResult;
    const labels = Array.from({ length: cycles + 1 }, (_, i) => i.toString());

    // 隨機調配 20 種半透明折線顏色
    const datasets = samplePaths.map((path, idx) => {
      // 首尾兩條高亮顯示，其他為半透明灰色以防雜亂
      const isHighlighted = idx === 0 || idx === 1;
      const color = isHighlighted
        ? idx === 0 
          ? 'rgba(129, 140, 248, 0.85)' // Indigo 400
          : 'rgba(245, 158, 11, 0.85)'  // Amber 500
        : 'rgba(148, 163, 184, 0.15)'; // Slate 400 transparent

      return {
        label: `軌跡 ${idx + 1}`,
        data: path.map(pt => pt.y),
        borderColor: color,
        borderWidth: isHighlighted ? 2.5 : 1,
        pointRadius: 0,
        pointHitRadius: 5,
        tension: 0.1,
        fill: false
      };
    });

    // 加入起始資金參考線與上限參考線
    datasets.push({
      label: '起始資金',
      data: Array(cycles + 1).fill(startingCapital),
      borderColor: 'rgba(244, 63, 94, 0.6)', // Rose 500
      borderDash: [5, 5],
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false
    });

    datasets.push({
      label: '資金上限 (Cap)',
      data: Array(cycles + 1).fill(cap),
      borderColor: 'rgba(16, 185, 129, 0.6)', // Emerald 500
      borderDash: [5, 5],
      borderWidth: 1.5,
      pointRadius: 0,
      fill: false
    });

    return { labels, datasets };
  }, [simulationResult, cycles, startingCapital, cap]);

  // 12. 圖表 B: 雙軸績效資料
  const performanceChartData = useMemo(() => {
    if (!simulationResult) return { labels: [], datasets: [] };
    const { history } = simulationResult;
    const labels = history.map(h => h.round.toString());
    const averageCapital = history.map(h => h.averageCapital);
    const breakEvenRate = history.map(h => h.breakEvenRate);

    return {
      labels,
      datasets: [
        {
          label: '平均期望資產 (左軸)',
          data: averageCapital,
          borderColor: 'rgba(99, 102, 241, 0.9)', // Indigo 500
          backgroundColor: 'rgba(99, 102, 241, 0.05)',
          borderWidth: 2.5,
          yAxisID: 'y',
          fill: true,
          tension: 0.1,
          pointRadius: 0
        },
        {
          label: '回本機率 (右軸)',
          data: breakEvenRate,
          borderColor: 'rgba(16, 185, 129, 0.9)', // Emerald 500
          borderWidth: 2,
          yAxisID: 'y1',
          fill: false,
          tension: 0.1,
          pointRadius: 0
        }
      ]
    };
  }, [simulationResult]);

  // 13. 圖表 C: 最終資產分布直方圖資料
  const distributionChartData = useMemo(() => {
    if (!simulationResult) return { labels: [], datasets: [] };
    const { finalCapitals } = simulationResult;

    // 將資產分為 12 個區間
    const numBins = 12;
    const binWidth = cap / numBins;
    const bins = Array(numBins).fill(0);
    let bankruptCount = 0;
    let capReachedCount = 0;

    finalCapitals.forEach(capital => {
      if (capital <= 0.01) {
        bankruptCount++;
      } else if (capital >= cap - 0.01) {
        capReachedCount++;
      } else {
        const binIndex = Math.min(numBins - 1, Math.floor(capital / binWidth));
        bins[binIndex]++;
      }
    });

    const labels = [
      '破產 (0)',
      ...Array.from({ length: numBins }, (_, i) => {
        const start = Math.round(i * binWidth);
        const end = Math.round((i + 1) * binWidth);
        return `${start}-${end}`;
      }),
      `上限 (${cap})`
    ];

    const data = [
      bankruptCount,
      ...bins,
      capReachedCount
    ];

    // 給破產、一般與達上限不同的顏色
    const backgroundColors = data.map((_, idx) => {
      if (idx === 0) return 'rgba(244, 63, 94, 0.7)'; // 破產為 Rose
      if (idx === data.length - 1) return 'rgba(16, 185, 129, 0.7)'; // 觸牆為 Emerald
      return 'rgba(99, 102, 241, 0.5)'; // 一般為 Indigo
    });

    const borderColors = data.map((_, idx) => {
      if (idx === 0) return 'rgb(244, 63, 94)';
      if (idx === data.length - 1) return 'rgb(16, 185, 129)';
      return 'rgba(99, 102, 241, 0.9)';
    });

    return {
      labels,
      datasets: [
        {
          label: '路徑數量',
          data,
          backgroundColor: backgroundColors,
          borderColor: borderColors,
          borderWidth: 1.5,
          borderRadius: 4
        }
      ]
    };
  }, [simulationResult, cap]);

  // 14. 圖表選項
  const pathsChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        labels: {
          filter: (legendItem) => ['起始資金', '資金上限 (Cap)'].includes(legendItem.text),
          color: '#e2e8f0',
          font: { family: 'Outfit, sans-serif', size: 11 }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        titleColor: '#f8fafc',
        bodyColor: '#e2e8f0',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { family: 'Outfit, sans-serif' } },
        grid: { color: 'rgba(255, 255, 255, 0.02)' },
        title: { display: true, text: '輪數 (Cycles)', color: '#64748b', font: { size: 11 } }
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#94a3b8', font: { family: 'Outfit, sans-serif' } },
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        title: { display: true, text: '資金餘額 (元)', color: '#64748b', font: { size: 11 } }
      }
    }
  };

  const performanceChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: { color: '#e2e8f0', font: { family: 'Outfit, sans-serif', size: 11 } }
      },
      tooltip: {
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 10,
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { family: 'Outfit, sans-serif' } },
        grid: { color: 'rgba(255, 255, 255, 0.02)' }
      },
      y: {
        type: 'linear',
        display: true,
        position: 'left',
        title: { display: true, text: '平均資產 (元)', color: '#94a3b8', font: { family: 'Outfit' } },
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(255, 255, 255, 0.05)' }
      },
      y1: {
        type: 'linear',
        display: true,
        position: 'right',
        title: { display: true, text: '回本率 (%)', color: '#10b981', font: { family: 'Outfit' } },
        grid: { drawOnChartArea: false },
        ticks: {
          color: '#94a3b8',
          callback: (value) => `${value}%`
        }
      }
    }
  };

  const distributionChartOptions = {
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
        padding: 10,
        cornerRadius: 8,
        callbacks: {
          title: (context) => `資產區間: ${context[0].label}`,
          label: (context) => {
            const val = context.raw;
            const pct = ((val / 5000) * 100).toFixed(2);
            return `路徑數: ${val} 條 (${pct}%)`;
          }
        }
      }
    },
    scales: {
      x: {
        ticks: { color: '#94a3b8', font: { family: 'Outfit, sans-serif', size: 10 } },
        grid: { color: 'rgba(255, 255, 255, 0.02)' }
      },
      y: {
        beginAtZero: true,
        ticks: { color: '#94a3b8' },
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        title: { display: true, text: '路徑數量 (條)', color: '#64748b', font: { size: 11 } }
      }
    }
  };

  // 動態寬度配置，以利 X 軸標籤展開
  const minChartWidth = useMemo(() => {
    if (chartTab === 'distribution') return '100%';
    const calculated = cycles * 12;
    return calculated > 600 ? `${calculated}px` : '100%';
  }, [cycles, chartTab]);

  return (
    <div className="space-y-6">
      {/* 標題與簡介 */}
      <div className="flex flex-col space-y-2">
        <h2 className="text-3xl font-extrabold tracking-tight text-slate-100 flex items-center gap-2">
          期望值與策略模擬 <span className="text-lg font-normal text-slate-400 font-mono">(Expected Value & Strategy)</span>
        </h2>
        <p className="text-slate-400 max-w-3xl leading-relaxed text-sm">
          這是一個進階的重複下注模擬器。您可以設定一組隨機「返還獎勵倍數與其機率」，並加入<strong className="font-semibold text-slate-100">初始資金</strong>、<strong className="font-semibold text-slate-100">投注額度</strong>、<strong className="font-semibold text-slate-100">破產機制 (Capital = 0)</strong> 以及 <strong className="font-semibold text-slate-100">資金上限 (Cap)</strong>。系統將執行 5,000 次蒙地卡羅軌跡，計算受限期望值與破產/回本機率。
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 左側：控制與倍數設定面板 */}
        <div className="lg:col-span-1 space-y-6">
          {/* 基本參數 */}
          <Card className="space-y-4">
            <h3 className="text-base font-bold text-slate-200 border-b border-slate-800 pb-3 flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-indigo-500 animate-pulse"></span>
                模擬基礎設定
              </span>
              <button
                onClick={() => setSeed(prev => prev + 1)}
                className="p-1 hover:bg-slate-800 rounded transition-colors text-slate-400 hover:text-slate-200"
                title="重新抽樣模擬"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </h3>

            {/* 初始資金 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">初始資金 (C₀)</label>
                <input
                  type="number"
                  min="10"
                  max="100000"
                  value={startingCapital}
                  onChange={(e) => setStartingCapital(Math.max(10, parseInt(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">單次投注額 (B)</label>
                <input
                  type="number"
                  min="1"
                  max={startingCapital}
                  value={betSize}
                  onChange={(e) => setBetSize(Math.max(1, parseInt(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* 上限與輪數 */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">數值上限 (Cap)</label>
                <input
                  type="number"
                  min={startingCapital}
                  max="1000000"
                  value={cap}
                  onChange={(e) => setCap(Math.max(startingCapital, parseInt(e.target.value) || 0))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-400">模擬輪數 (N)</label>
                <input
                  type="number"
                  min="5"
                  max="500"
                  value={cycles}
                  onChange={(e) => setCycles(Math.max(5, Math.min(500, parseInt(e.target.value) || 0)))}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
          </Card>

          {/* 返還倍數與機率表格 */}
          <Card className="space-y-4">
            <div className="flex justify-between items-center border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-slate-200 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-purple-400" />
                倍數與機率分配
              </h3>
              <button
                onClick={handleAddRow}
                className="flex items-center gap-1 bg-indigo-600 hover:bg-indigo-500 text-white text-xs px-2.5 py-1.5 rounded-lg transition-colors font-medium cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                新增
              </button>
            </div>

            {/* 表格本體 */}
            <div className="max-h-[220px] overflow-y-auto space-y-2 pr-1">
              <div className="grid grid-cols-12 gap-2 text-xs font-bold text-slate-400 px-1">
                <div className="col-span-5">返還倍數 (x)</div>
                <div className="col-span-5">出現機率 (%)</div>
                <div className="col-span-2 text-center">刪除</div>
              </div>

              {distribution.map((item) => (
                <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      value={item.multiplier}
                      onChange={(e) => handleUpdateRow(item.id, 'multiplier', e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800/80 rounded px-2.5 py-1 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-5">
                    <input
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      value={item.probability}
                      onChange={(e) => handleUpdateRow(item.id, 'probability', e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800/80 rounded px-2.5 py-1 text-slate-200 font-mono text-sm focus:border-indigo-500 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <button
                      onClick={() => handleDeleteRow(item.id)}
                      disabled={distribution.length <= 1}
                      className="p-1 hover:bg-rose-950/40 text-slate-500 hover:text-rose-400 rounded transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* 機率檢驗資訊 */}
            <div className="pt-2 border-t border-slate-900 flex justify-between items-center text-xs">
              <span className="text-slate-400 font-medium">機率總和：</span>
              <span
                className={`font-mono font-bold ${
                  totalProbability === 100 
                    ? 'text-emerald-400' 
                    : 'text-amber-400'
                }`}
              >
                {totalProbability === 100 ? '✓ 100%' : `⚠ ${totalProbability}%`}
              </span>
            </div>
            {totalProbability !== 100 && (
              <p className="text-[10px] text-slate-500 leading-normal bg-slate-950/60 p-2 rounded border border-slate-900">
                機率總和不為 100%。系統將自動等比例調整（如：各項機率除以 {totalProbability}%），確保機率分布收斂。
              </p>
            )}
          </Card>
        </div>

        {/* 右側：指標卡與圖表呈現 */}
        <div className="lg:col-span-2 space-y-6">
          {/* 指標 Dashboard */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* 理論單輪期望值 */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 relative overflow-hidden group">
              <span className="text-xs font-bold text-indigo-400 block mb-1">理論單輪收益率</span>
              <h4 className={`text-2xl font-extrabold font-mono ${theoreticalExpectedMultiplier >= 1 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {((theoreticalExpectedMultiplier - 1) * 100).toFixed(1)}%
              </h4>
              <p className="text-[10px] text-slate-500 mt-2">期望倍數: {theoreticalExpectedMultiplier}x</p>
            </div>

            {/* 平均最終資產 */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 relative overflow-hidden group">
              <span className="text-xs font-bold text-purple-400 block mb-1">模擬平均最終資產</span>
              <h4 className="text-2xl font-extrabold text-slate-100 font-mono">
                {simulationResult ? simulationResult.finalStats.averageCapital : '...'}
              </h4>
              <p className="text-[10px] text-slate-500 mt-2">
                初始: {startingCapital} 元 → {simulationResult ? `${simulationResult.finalStats.expectedReturnRate >= 0 ? '+' : ''}${simulationResult.finalStats.expectedReturnRate}%` : '...'}
              </p>
            </div>

            {/* 破產率與觸牆率 */}
            <div className="p-4 rounded-xl bg-slate-900/50 border border-slate-800/80 relative overflow-hidden group">
              <span className="text-xs font-bold text-amber-400 block mb-1">終端破產 / 觸上限率</span>
              <h4 className="text-lg font-extrabold text-slate-200 font-mono">
                {simulationResult 
                  ? `${simulationResult.finalStats.bankruptcyRate}% / ${simulationResult.finalStats.capReachedRate}%` 
                  : '...'}
              </h4>
              <p className="text-[10px] text-slate-500 mt-2">
                最終回本率: {simulationResult ? `${simulationResult.finalStats.breakEvenRate}%` : '...'}
              </p>
            </div>
          </div>

          {/* 圖表展示 Card */}
          <Card className="p-6 relative overflow-hidden" hoverEffect={false}>
            {/* 圖表 Tab 切換 */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-slate-800 pb-4 mb-6 space-y-3 sm:space-y-0">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-bold text-slate-200">蒙地卡羅統計圖表 (5,000次路徑)</span>
              </div>
              <div className="flex bg-slate-950 p-1 rounded-xl border border-slate-900">
                <button
                  onClick={() => setChartTab('paths')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    chartTab === 'paths'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  軌跡模擬
                </button>
                <button
                  onClick={() => setChartTab('performance')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    chartTab === 'performance'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  回本率與期望值
                </button>
                <button
                  onClick={() => setChartTab('distribution')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-200 ${
                    chartTab === 'distribution'
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  最終資產分布
                </button>
              </div>
            </div>

            {/* 圖表渲染 */}
            {isSimulating ? (
              <div className="h-[350px] flex flex-col items-center justify-center space-y-3 text-slate-400">
                <RefreshCw className="h-8 w-8 text-indigo-500 animate-spin" />
                <span className="text-sm font-mono">模擬運算中...</span>
              </div>
            ) : simulationResult ? (
              <div className="chart-scroll-container pb-2">
                <div style={{ width: minChartWidth, height: '350px' }}>
                  {chartTab === 'paths' && (
                    <Line data={pathsChartData} options={pathsChartOptions} />
                  )}
                  {chartTab === 'performance' && (
                    <Line data={performanceChartData} options={performanceChartOptions} />
                  )}
                  {chartTab === 'distribution' && (
                    <Bar data={distributionChartData} options={distributionChartOptions} />
                  )}
                </div>
              </div>
            ) : null}

            {/* 底部提醒 */}
            {chartTab !== 'distribution' && minChartWidth !== '100%' && (
              <div className="mt-3 flex items-center justify-center gap-1 text-[11px] text-slate-500 md:hidden animate-pulse">
                <HelpCircle className="h-3.5 w-3.5 text-indigo-400" />
                <span>可水平滑動查看 {cycles} 輪的完整波動曲線</span>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
