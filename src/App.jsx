import React, { useState } from 'react';
import Navbar from './components/Navbar';
import BinomialModule from './components/BinomialModule';
import GeometricModule from './components/GeometricModule';
import StrategyModule from './components/StrategyModule';
import TestingModule from './components/TestingModule';
import { Calendar, Compass, Layout } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState('binomial');

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-950 text-slate-100 font-sans">
      
      {/* 導覽列 */}
      <Navbar activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* 主內容區 */}
      <main className="flex-1 flex flex-col overflow-x-hidden min-h-[calc(100vh-64px)] md:h-screen">
        
        {/* 桌機端頂部麵包屑 / 標題列 */}
        <header className="hidden md:flex items-center justify-between px-8 py-5 border-b border-slate-900 bg-slate-950/40 backdrop-blur-sm">
          <div className="flex items-center space-x-2 text-xs text-slate-400">
            <Layout className="h-4 w-4 text-indigo-400" />
            <span>Dashboard</span>
            <span>/</span>
            <span className="text-slate-300 font-semibold">
              {activeTab === 'binomial' && '二項分布 (Binomial)'}
              {activeTab === 'geometric' && '幾何分布 (Geometric)'}
              {activeTab === 'strategy' && '期望值與策略模擬'}
              {activeTab === 'testing' && '合理性假設檢定 (Hypothesis Testing)'}
            </span>
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono">
            <Calendar className="h-4 w-4 text-indigo-400" />
            <span>互動式學習面板</span>
          </div>
        </header>

        {/* 模組主要顯示區域 */}
        <section className="flex-grow p-4 sm:p-6 md:p-8 max-w-7xl w-full mx-auto overflow-y-auto">
          {activeTab === 'binomial' && <BinomialModule />}
          {activeTab === 'geometric' && <GeometricModule />}
          {activeTab === 'strategy' && <StrategyModule />}
          {activeTab === 'testing' && <TestingModule />}
        </section>
      </main>
    </div>
  );
}
