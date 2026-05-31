import React from 'react';

/**
 * 高質感的玻璃擬物化卡片元件
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - 子元件
 * @param {string} props.className - 附加樣式類名
 * @param {boolean} props.hoverEffect - 是否啟用懸停微調與光暈效果
 */
export default function Card({ children, className = '', hoverEffect = true }) {
  return (
    <div
      className={`glass-panel p-6 rounded-2xl ${
        hoverEffect ? 'glass-panel-hover' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
