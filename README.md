# 互動式機率與期望值視覺化實驗室 (Interactive Probability & Expectation Lab)

一個將抽象機率、幾何分布、二項分布與期望值決策策略具象化的互動式學習 Dashboard，旨在幫助理解數學與機率統計概念。

👉 **[專案線上示範網頁 (Demo)](#)** *(部署完成後可在此處填入您的 GitHub Pages 網址)*

---

## 🚀 核心功能模組

### 1. 二項分布視覺化 (Binomial Distribution)
*   **參數調校**：支援獨立試驗次數 $n$ (1~100) 與成功機率 $p$ (0.01~0.99) 的即時調整。
*   **輔助線高亮**：動態計算期望值 $E(X)$、變異數 $Var(X)$、標準差 $\sigma$ 與眾數 (Mode)，並可點擊指標卡片在圖表上直接疊加期望值虛線及 $\pm 1\sigma$ 標準差區間。
*   **精準計算**：底層採用對數相加演算法，防止大數階乘時浮點數溢位。

### 2. 幾何分布視覺化 (Geometric Distribution)
*   **動態刻度**：自動計算累積機率達 99% 的次數 $k_{max}$ 作為 X 軸上限，維持圖表美觀與效能。
*   **雙軸與分頁**：支援 PMF (單次成功機率) 與 CDF (前 k 次內至少成功一次的累積機率) 並列、單獨顯示。
*   **特徵高亮**：高亮首項眾數，並動態繪製期望值與標準差區間。

### 3. 期望值與策略模擬 (Monte Carlo Simulation)
*   **自訂倍數機率**：支援動態新增多組返還倍數與機率分布，若總和不為 100% 系統會自動進行等比歸一化。
*   **蒙地卡羅模擬**：單次運行 5,000 條資金軌跡，並結合初始資金、投注額度、破產限制與資金上限 (Cap)。
*   **三維度統計圖**：
    *   *軌跡模擬*：隨機抽取並展示 20 條模擬折線。
    *   *期望與回本率*：展示平均期望資產 (左 Y 軸) 與回本機率 (右 Y 軸) 的演變過程。
    *   *最終資產分布*：以直方圖呈現 5,000 次模擬終端的資產落點區間，並特別標示破產 (紅) 與達上限 (綠) 比例。

### 4. 合理性假設檢定 (Hypothesis Testing)
*   **檢定假設**：支援單樣本比例的二項檢定 (Exact Binomial Test)，可選自訂雙尾、左尾、右尾或依據宣稱文字自動綁定假設。
*   **顯著決策**：自訂顯著水準 $\alpha$（1%、5%、10%），動態計算雙尾/單尾 $p$-value。
*   **拒絕域視覺化**：圖表中落入拒絕域的機率區間會自動標示為紅色，實際觀察值高亮為藍色，讓假設檢定決策一目了然。

---

## 🛠️ 技術棧與架構

*   **前端框架**：React 19
*   **建置工具**：Vite 8
*   **樣式系統**：Tailwind CSS v4 (採用 Glassmorphism 玻璃擬物化現代介面設計)
*   **數據可視化**：Chart.js v4 + React-Chartjs-2 v5 (搭配 Canvas 自訂插件繪製輔助線)
*   **圖標庫**：Lucide React

---

## 💻 本地開發步驟

1.  **複製專案**
    ```bash
    git clone https://github.com/您的帳號/Visual_Learning.git
    cd Visual_Learning
    ```

2.  **安裝依賴項目**
    ```bash
    npm install
    ```

3.  **啟動本地開發伺服器**
    ```bash
    npm run dev
    ```

4.  **專案打包**
    ```bash
    npm run build
    ```

---

## 📦 GitHub Pages 部署說明

本專案已配置 GitHub Actions 工作流設定，當您推送至 `main` 分支時會自動進行打包部署。

1.  請確認在 [vite.config.js](file:///c:/Howard_WorkSpace/Projects/Visual_Learning/Visual_Learning_ws/vite.config.js) 中的 `base` 設為您的 Repository 名稱：
    ```javascript
    base: '/Visual_Learning/',
    ```
2.  前往您 GitHub 專案的 **Settings** -> **Pages**。
3.  在 **Build and deployment** 下的 **Source** 選擇 **GitHub Actions**。
4.  未來只要執行 `git push` 到 `main` 分支，工作流就會自動編譯並發布。
