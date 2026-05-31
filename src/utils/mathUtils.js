/**
 * 數學與機率統計工具函數集
 */

/**
 * 安全地計算二項分布的機率質量函數 (PMF)
 * 使用對數運算防止大數溢位或精確度丟失
 * P(X = k) = C(n, k) * p^k * (1 - p)^(n - k)
 * 
 * @param {number} n - 試驗次數
 * @param {number} k - 成功次數
 * @param {number} p - 單次成功機率
 * @returns {number} 機率值 (0 ~ 1)
 */
export function binomialPMF(n, k, p) {
  if (k < 0 || k > n) return 0;
  if (p === 0) return k === 0 ? 1 : 0;
  if (p === 1) return k === n ? 1 : 0;

  // 計算 ln C(n, k) = ln(n!) - ln(k!) - ln((n-k)!)
  let lnComb = 0;
  const minK = Math.min(k, n - k);
  for (let i = 1; i <= minK; i++) {
    lnComb += Math.log(n - minK + i) - Math.log(i);
  }

  // ln P(X = k) = ln C(n, k) + k * ln(p) + (n - k) * ln(1 - p)
  const lnProb = lnComb + k * Math.log(p) + (n - k) * Math.log(1 - p);
  return Math.exp(lnProb);
}

/**
 * 計算幾何分布的機率質量函數 (PMF)
 * 首次成功發生在第 k 次的機率
 * P(X = k) = (1 - p)^(k - 1) * p
 * 
 * @param {number} k - 試驗次數 (k >= 1)
 * @param {number} p - 單次成功機率
 * @returns {number} 機率值
 */
export function geometricPMF(k, p) {
  if (k < 1) return 0;
  return Math.pow(1 - p, k - 1) * p;
}

/**
 * 計算幾何分布的累積分配函數 (CDF)
 * 在前 k 次內至少成功一次的機率
 * P(X <= k) = 1 - (1 - p)^k
 * 
 * @param {number} k - 試驗次數
 * @param {number} p - 單次成功機率
 * @returns {number} 累積機率值
 */
export function geometricCDF(k, p) {
  if (k < 1) return 0;
  return 1 - Math.pow(1 - p, k);
}

/**
 * 動態計算幾何分布 X 軸上限 k_max
 * 使得累積機率 P(X <= k_max) >= 0.99
 * 為了圖表美觀與效能，範圍限制在 5 至 150 之間
 * 
 * @param {number} p - 成功機率
 * @returns {number} 建議 of k_max
 */
export function getGeometricMaxK(p) {
  if (p >= 0.99) return 5;
  if (p <= 0.01) return 150;
  
  const k = Math.ceil(Math.log(0.01) / Math.log(1 - p));
  return Math.min(150, Math.max(5, k));
}

/**
 * 蒙地卡羅策略模擬器
 * 模擬在自訂倍數、機率分布與數值上限 (Cap) 及破產限制下的重複投注結果
 */
export function runStrategySimulation({
  multipliers,
  probabilities,
  startingCapital,
  betSize,
  cap,
  cycles,
  numSimulations = 5000
}) {
  const probSum = probabilities.reduce((a, b) => a + b, 0);
  const normalizedProbs = probabilities.map(p => p / (probSum || 1));

  const cumProbs = [];
  let sum = 0;
  for (let i = 0; i < normalizedProbs.length; i++) {
    sum += normalizedProbs[i];
    cumProbs.push(sum);
  }

  const getRandomMultiplier = () => {
    const r = Math.random();
    for (let i = 0; i < cumProbs.length; i++) {
      if (r < cumProbs[i]) {
        return multipliers[i];
      }
    }
    return multipliers[multipliers.length - 1];
  };

  const statsOverTime = Array.from({ length: cycles + 1 }, () => ({
    averageCapital: 0,
    breakEvenCount: 0,
    bankruptCount: 0,
    capReachedCount: 0
  }));

  const numSamplePaths = 20;
  const samplePaths = Array.from({ length: numSamplePaths }, () => []);
  const sampleIndices = new Set();
  while (sampleIndices.size < Math.min(numSamplePaths, numSimulations)) {
    sampleIndices.add(Math.floor(Math.random() * numSimulations));
  }
  const sampleIndicesArray = Array.from(sampleIndices);

  const finalCapitals = [];

  for (let sim = 0; sim < numSimulations; sim++) {
    let currentCapital = startingCapital;
    const isSampled = sampleIndicesArray.indexOf(sim);
    
    statsOverTime[0].averageCapital += currentCapital;
    statsOverTime[0].breakEvenCount += 1;
    if (isSampled !== -1) {
      samplePaths[isSampled].push({ x: 0, y: currentCapital });
    }

    for (let t = 1; t <= cycles; t++) {
      if (currentCapital <= 0.01) {
        currentCapital = 0;
      } else {
        const currentBet = Math.min(currentCapital, betSize);
        const mult = getRandomMultiplier();
        currentCapital = currentCapital - currentBet + (currentBet * mult);
        if (currentCapital >= cap) {
          currentCapital = cap;
        }
      }

      statsOverTime[t].averageCapital += currentCapital;
      if (currentCapital >= startingCapital) {
        statsOverTime[t].breakEvenCount += 1;
      }
      if (currentCapital <= 0.01) {
        statsOverTime[t].bankruptCount += 1;
      }
      if (currentCapital >= cap - 0.01) {
        statsOverTime[t].capReachedCount += 1;
      }

      if (isSampled !== -1) {
        samplePaths[isSampled].push({ x: t, y: Math.round(currentCapital * 100) / 100 });
      }
    }
    
    finalCapitals.push(Math.round(currentCapital * 100) / 100);
  }

  const history = statsOverTime.map((stat, t) => ({
    round: t,
    averageCapital: Math.round((stat.averageCapital / numSimulations) * 100) / 100,
    breakEvenRate: Math.round((stat.breakEvenCount / numSimulations) * 10000) / 100,
    bankruptcyRate: Math.round((stat.bankruptCount / numSimulations) * 10000) / 100,
    capReachedRate: Math.round((stat.capReachedCount / numSimulations) * 10000) / 100
  }));

  const finalStats = history[cycles];

  return {
    history,
    samplePaths,
    finalCapitals,
    finalStats: {
      expectedReturnRate: Math.round(((finalStats.averageCapital - startingCapital) / startingCapital) * 10000) / 100,
      averageCapital: finalStats.averageCapital,
      breakEvenRate: finalStats.breakEvenRate,
      bankruptcyRate: finalStats.bankruptcyRate,
      capReachedRate: finalStats.capReachedRate
    }
  };
}

/**
 * 計算單樣本比例二項檢定 (Exact Binomial Test) 的雙尾/單尾 p-value
 * H0: p = p0
 * 
 * @param {number} n - 試驗次數
 * @param {number} x - 實際觀察成功次數
 * @param {number} p0 - 宣稱之成功機率
 * @param {string} tailType - 'two' | 'right' | 'left'
 * @returns {number} p-value (0 ~ 1)
 */
export function binomialTestPValue(n, x, p0, tailType) {
  if (x < 0 || x > n) return 0;
  if (p0 === 0) {
    if (tailType === 'right' || tailType === 'two') return x > 0 ? 0 : 1;
    return x === 0 ? 1 : 0;
  }
  if (p0 === 1) {
    if (tailType === 'left' || tailType === 'two') return x < n ? 0 : 1;
    return x === n ? 1 : 0;
  }

  if (tailType === 'right') {
    // P(X >= x)
    let sum = 0;
    for (let k = x; k <= n; k++) {
      sum += binomialPMF(n, k, p0);
    }
    return Math.min(1, Math.max(0, sum));
  } else if (tailType === 'left') {
    // P(X <= x)
    let sum = 0;
    for (let k = 0; k <= x; k++) {
      sum += binomialPMF(n, k, p0);
    }
    return Math.min(1, Math.max(0, sum));
  } else {
    // 'two' (雙尾)
    // 尋找所有機率小於或等於觀察點機率的事件，並加總
    const observedPMF = binomialPMF(n, x, p0);
    let sum = 0;
    const eps = 1e-9; // 處理浮點數誤差
    for (let k = 0; k <= n; k++) {
      const pmf = binomialPMF(n, k, p0);
      if (pmf <= observedPMF + eps) {
        sum += pmf;
      }
    }
    return Math.min(1, Math.max(0, sum));
  }
}
