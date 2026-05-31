import React, { useState } from 'react';
import { BarChart3, TrendingUp, Coins, Menu, X, GraduationCap, Compass, Scale } from 'lucide-react';

/**
 * 響應式側邊導覽列元件
 * 
 * @param {Object} props
 * @param {string} props.activeTab - 當前選中的分頁 ID
 * @param {function} props.setActiveTab - 切換分頁的函數
 */
export default function Navbar({ activeTab, setActiveTab }) {
  const [isOpen, setIsOpen] = useState(false);

  const menuItems = [
    {
      id: 'binomial',
      name: '二項分布',
      subtitle: 'Binomial Distribution',
      icon: BarChart3,
      description: '重複獨立試驗的成功次數機率'
    },
    {
      id: 'geometric',
      name: '幾何分布',
      subtitle: 'Geometric Distribution',
      icon: TrendingUp,
      description: '首次成功所需試驗次數機率'
    },
    {
      id: 'strategy',
      name: '期望值與策略分析',
      subtitle: 'Expected Value & Strategy',
      icon: Coins,
      description: '帶有上限與破產機率的模擬'
    },
    {
      id: 'testing',
      name: '合理性假設檢定',
      subtitle: 'Reasonableness Testing',
      icon: Scale,
      description: '二項檢定與宣稱合理性判定'
    }
  ];

  const handleSelect = (id) => {
    setActiveTab(id);
    setIsOpen(false);
  };

  return (
    <>
      {/* 行動端頂部導覽列 */}
      <header className="md:hidden flex items-center justify-between px-6 py-4 bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 sticky top-0 z-40">
        <div className="flex items-center space-x-2">
          <GraduationCap className="h-6 w-6 text-indigo-400" />
          <span className="font-bold text-lg tracking-wider gradient-text bg-gradient-to-r from-indigo-400 to-purple-400">
            視覺化學習
          </span>
        </div>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 text-slate-400 hover:text-slate-100 focus:outline-none transition-colors duration-200"
          aria-label="切換選單"
        >
          {isOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </header>

      {/* 行動端側邊欄抽屜遮罩 (Overlay) */}
      {isOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40 transition-opacity duration-300"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* 側邊欄本體 */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-72 bg-slate-950/95 border-r border-slate-900 backdrop-blur-md flex flex-col justify-between py-6 px-4 transition-transform duration-300 ease-in-out md:translate-x-0 md:sticky md:h-screen ${
          isOpen ? 'translate-x-0 pt-20 md:pt-6' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div>
          {/* Logo 與主標題 */}
          <div className="hidden md:flex items-center space-x-3 px-3 mb-8">
            <div className="bg-indigo-600/20 p-2 rounded-xl border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.2)]">
              <GraduationCap className="h-7 w-7 text-indigo-400" />
            </div>
            <div>
              <h1 className="font-extrabold text-xl tracking-wide bg-gradient-to-r from-indigo-300 to-purple-400 bg-clip-text text-transparent">
                視覺化學習
              </h1>
              <p className="text-[10px] uppercase tracking-widest text-slate-500 font-semibold">
                Interactive Math Lab
              </p>
            </div>
          </div>

          {/* 導覽選單清單 */}
          <nav className="space-y-2">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleSelect(item.id)}
                  className={`w-full flex items-start space-x-3 px-4 py-3.5 rounded-xl transition-all duration-300 text-left group ${
                    isActive
                      ? 'bg-gradient-to-r from-indigo-900/60 to-purple-900/40 text-slate-100 border-l-4 border-indigo-500 shadow-md shadow-indigo-950/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/50 border-l-4 border-transparent'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 mt-0.5 flex-shrink-0 transition-transform duration-300 ${
                      isActive ? 'text-indigo-400 scale-110' : 'text-slate-500 group-hover:text-slate-400'
                    }`}
                  />
                  <div className="overflow-hidden">
                    <p className={`font-semibold text-sm ${isActive ? 'text-indigo-200' : 'text-slate-300'}`}>
                      {item.name}
                    </p>
                    <p className="text-[11px] text-slate-500 tracking-wide mt-0.5 truncate">
                      {item.subtitle}
                    </p>
                  </div>
                </button>
              );
            })}
          </nav>
        </div>

        {/* 側邊欄底部 Credit */}
        <div className="px-4 py-3 border-t border-slate-900/80">
          <div className="flex items-center space-x-2 text-xs text-slate-500">
            <Compass className="h-4 w-4 text-indigo-500/60" />
            <span>互動式機率與期望值實驗室</span>
          </div>
          <p className="text-[10px] text-slate-600 mt-1 font-mono">v1.0.0 • Built for Mathematics</p>
        </div>
      </aside>
    </>
  );
}
