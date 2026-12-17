import { MONTHLY_FINANCIALS } from '../data/mockDatabase';
import {
  DashboardSnapshot,
  ForecastBacktestStep,
  ForecastModelComparison,
  ForecastModelName,
  ForecastPoint,
  ForecastResult,
  GlobalFilterState,
} from '../types/finsight';

const NEXT_MONTH_LABELS: Record<string, string[]> = {
  'FY2025-26': ['Apr 26 (F)', 'May 26 (F)', 'Jun 26 (F)'],
  'FY2024-25': ['Apr 25 (F)', 'May 25 (F)', 'Jun 25 (F)'],
};

// Calendar month indices for Apr, May, Jun = 0, 1, 2
const FORECAST_MONTH_INDICES = [0, 1, 2];

function predictSma(train: number[]): number {
  const win = train.slice(-Math.min(3, train.length));
  return win.reduce((s, v) => s + v, 0) / (win.length || 1);
}

function predictWma(train: number[]): number {
  const win = train.slice(-Math.min(3, train.length));
  let weightedSum = 0;
  let weightTotal = 0;
  win.forEach((v, i) => {
    const w = i + 1;
    weightedSum += v * w;
    weightTotal += w;
  });
  return weightTotal > 0 ? weightedSum / weightTotal : 0;
}

function fitLinearTrend(train: number[]): { intercept: number; slope: number; mean: number } {
  const n = train.length;
  const mean = train.reduce((s, v) => s + v, 0) / (n || 1);
  if (n < 2) return { intercept: mean, slope: 0, mean };
  const meanX = (n - 1) / 2;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = i - meanX;
    num += dx * (train[i] - mean);
    den += dx * dx;
  }
  const rawSlope = den > 0 ? num / den : 0;
  // Guardrail clamp to +/- 6% of mean per month to avoid erratic spikes on short windows
  const maxStep = mean * 0.06;
  const slope = Math.max(-maxStep, Math.min(maxStep, rawSlope));
  const intercept = mean - slope * meanX;
  return { intercept, slope, mean };
}

function predictLinear(train: number[], stepsAhead = 1): number {
  const { intercept, slope, mean } = fitLinearTrend(train);
  const pred = intercept + slope * (train.length - 1 + stepsAhead);
  return Math.max(mean * 0.5, Math.min(mean * 1.8, pred));
}

export const forecastEngine = {
  generateForecast(snapshot: DashboardSnapshot, filters: GlobalFilterState): ForecastResult {
    const history = snapshot.monthlySeries;
    const minRequiredMonths = 4;

    if (history.length < minRequiredMonths) {
      return {
        enabled: false,
        disabledReason: `Forecasting requires at least ${minRequiredMonths} consecutive months of historical ledger data (currently ${history.length} months selected in ${snapshot.periodLabel}). Switch Date Range to Full FY or Last 6 Months to unlock multi-model comparison and rolling backtesting.`,
        historyMonthsUsed: history.length,
        horizonMonths: 3,
        selectedModel: 'WMA',
        methodology:
          'Multi-model comparison (SMA, WMA, Linear Trend OLS, Historical Seasonality) disabled under 4-month threshold.',
        modelComparisons: [],
        backtestSteps: [],
        assumptions: {
          revenueGrowthRatePct: 0,
          expenseInflationPct: 0,
          collectionEfficiencyPct: 0,
          overdueRecoveryPerMonth: 0,
          payableSettlementRatioPct: 0,
        },
        backtest: {
          holdoutMonths: 0,
          revenueMae: 0,
          revenueWapePct: 0,
          revenueMapePct: 0,
          expenseMae: 0,
          expenseWapePct: 0,
          expenseMapePct: 0,
          intervalMultiplier: 1.28,
          confidenceNote: 'Insufficient history for rolling walk-forward backtest.',
        },
        series: [],
        totals: {
          baselineRevenue3M: 0,
          optimisticRevenue3M: 0,
          pessimisticRevenue3M: 0,
          revenueLower3M: 0,
          revenueUpper3M: 0,
          baselineExpenses3M: 0,
          projectedEndingCashBaseline: snapshot.cashPosition.totalCash,
          projectedEndingCashOptimistic: snapshot.cashPosition.totalCash,
          projectedEndingCashPessimistic: snapshot.cashPosition.totalCash,
          projectedEndingCashLower: snapshot.cashPosition.totalCash,
          projectedEndingCashUpper: snapshot.cashPosition.totalCash,
        },
      };
    }

    const revHistory = history.map((m) => m.revenue);
    const expHistory = history.map((m) => m.expenses);

    // Check prior-FY seasonal index availability (exists when viewing FY2025-26)
    const priorFyRecords =
      filters.financialYear === 'FY2025-26'
        ? MONTHLY_FINANCIALS.filter(
            (r) => r.companyId === snapshot.company.id && r.financialYear === 'FY2024-25'
          ).sort((a, b) => a.monthIndex - b.monthIndex)
        : [];
    const seasonalAvailable = priorFyRecords.length === 12;

    const priorAvgRev =
      seasonalAvailable
        ? priorFyRecords.reduce((s, r) => s + r.totalRevenue, 0) / 12
        : 1;
    const priorAvgExp =
      seasonalAvailable
        ? priorFyRecords.reduce((s, r) => s + (r.totalCogs + r.totalOperatingExpenses), 0) / 12
        : 1;

    // Derive monthIndex (0..11) for each item in history using monthKey (e.g., 2025-04 -> 0)
    const getFiscalMonthIndex = (monthKey: string): number => {
      const m = Number(monthKey.split('-')[1] || 4);
      return (m - 4 + 12) % 12;
    };

    const predictSeasonal = (
      train: number[],
      targetFiscalIdx: number,
      isRevenue: boolean
    ): number => {
      const baseRunRate = predictWma(train);
      if (!seasonalAvailable) return baseRunRate;
      const priorMatch = priorFyRecords.find((r) => r.monthIndex === targetFiscalIdx);
      if (!priorMatch) return baseRunRate;
      const priorVal = isRevenue
        ? priorMatch.totalRevenue
        : priorMatch.totalCogs + priorMatch.totalOperatingExpenses;
      const priorMean = isRevenue ? priorAvgRev : priorAvgExp;
      const seasonalIdx = priorMean > 0 ? priorVal / priorMean : 1;
      // Blend 65% seasonal index with 35% flat run-rate for stability
      return baseRunRate * (0.35 + 0.65 * seasonalIdx);
    };

    // Rolling 1-step-ahead walk-forward backtest across holdout periods
    const holdoutCount = history.length >= 8 ? 4 : history.length >= 6 ? 3 : 2;
    const startHoldout = history.length - holdoutCount;

    const evaluateModel = (model: ForecastModelName) => {
      if (model === 'Seasonal' && !seasonalAvailable) {
        return {
          comparison: {
            model,
            available: false,
            unavailableReason:
              'Requires prior-FY seasonal index (FY 2023-24 is outside the 2-year simulated dataset).',
            revenueMae: 0,
            revenueWapePct: 999,
            revenueMapePct: 999,
            expenseMae: 0,
            expenseWapePct: 999,
            expenseMapePct: 999,
            isSelected: false,
            description: 'Prior-FY same-month seasonal index applied to recent run-rate.',
          } as ForecastModelComparison,
          steps: [] as ForecastBacktestStep[],
        };
      }

      const steps: ForecastBacktestStep[] = [];
      let sumAbsRevErr = 0;
      let sumRevActual = 0;
      let sumRevPctErr = 0;
      let sumAbsExpErr = 0;
      let sumExpActual = 0;
      let sumExpPctErr = 0;

      for (let i = startHoldout; i < history.length; i++) {
        const trainRev = revHistory.slice(0, i);
        const trainExp = expHistory.slice(0, i);
        const fiscalIdx = getFiscalMonthIndex(history[i].monthKey);

        let predRev = 0;
        let predExp = 0;
        if (model === 'SMA') {
          predRev = predictSma(trainRev);
          predExp = predictSma(trainExp);
        } else if (model === 'WMA') {
          predRev = predictWma(trainRev);
          predExp = predictWma(trainExp);
        } else if (model === 'Linear Trend') {
          predRev = predictLinear(trainRev, 1);
          predExp = predictLinear(trainExp, 1);
        } else {
          predRev = predictSeasonal(trainRev, fiscalIdx, true);
          predExp = predictSeasonal(trainExp, fiscalIdx, false);
        }

        const actRev = revHistory[i];
        const actExp = expHistory[i];
        const absRevErr = Math.abs(actRev - predRev);
        const absExpErr = Math.abs(actExp - predExp);
        const pctErr = actRev > 0 ? (absRevErr / actRev) * 100 : 0;

        sumAbsRevErr += absRevErr;
        sumRevActual += actRev;
        sumRevPctErr += pctErr;
        sumAbsExpErr += absExpErr;
        sumExpActual += actExp;
        sumExpPctErr += actExp > 0 ? (absExpErr / actExp) * 100 : 0;

        steps.push({
          monthLabel: history[i].label,
          actualRevenue: actRev,
          predictedRevenue: Math.round(predRev),
          absError: Math.round(absRevErr),
          absPctError: +pctErr.toFixed(1),
        });
      }

      const revMae = Math.round(sumAbsRevErr / holdoutCount);
      const revWape = sumRevActual > 0 ? +((sumAbsRevErr / sumRevActual) * 100).toFixed(1) : 0;
      const revMape = +(sumRevPctErr / holdoutCount).toFixed(1);
      const expMae = Math.round(sumAbsExpErr / holdoutCount);
      const expWape = sumExpActual > 0 ? +((sumAbsExpErr / sumExpActual) * 100).toFixed(1) : 0;
      const expMape = +(sumExpPctErr / holdoutCount).toFixed(1);

      const descriptions: Record<ForecastModelName, string> = {
        SMA: 'Trailing 3-month equal-weighted Simple Moving Average.',
        WMA: 'Trailing 3-month linearly Weighted Moving Average (1:2:3 recency weights).',
        'Linear Trend': 'Ordinary Least Squares (OLS) linear trend regression across selected history.',
        Seasonal: 'Prior-FY same-month seasonal index blended with current WMA run-rate.',
      };

      return {
        comparison: {
          model,
          available: true,
          revenueMae: revMae,
          revenueWapePct: revWape,
          revenueMapePct: revMape,
          expenseMae: expMae,
          expenseWapePct: expWape,
          expenseMapePct: expMape,
          isSelected: false,
          description: descriptions[model],
        } as ForecastModelComparison,
        steps,
      };
    };

    const candidates: ForecastModelName[] = ['SMA', 'WMA', 'Linear Trend', 'Seasonal'];
    const evaluated = candidates.map((m) => evaluateModel(m));
    const availableModels = evaluated
      .filter((e) => e.comparison.available)
      .sort(
        (a, b) =>
          a.comparison.revenueWapePct - b.comparison.revenueWapePct ||
          a.comparison.revenueMae - b.comparison.revenueMae
      );

    const winner = availableModels[0];
    winner.comparison.isSelected = true;
    const selectedModel = winner.comparison.model;
    const modelComparisons = evaluated.map((e) => e.comparison);

    // Build 3-month forecast iteratively using selectedModel
    const futureLabels =
      NEXT_MONTH_LABELS[filters.financialYear] || ['M+1 (F)', 'M+2 (F)', 'M+3 (F)'];
    const intervalMultiplier = 1.28; // ~80% empirical range derived from historical MAE

    const series: ForecastPoint[] = history.map((m, idx) => ({
      label: m.label,
      isForecast: false,
      actualRevenue: m.revenue,
      actualExpenses: m.expenses,
      actualCash: m.cashClosing,
      ...(idx === history.length - 1
        ? {
            baselineRevenue: m.revenue,
            optimisticRevenue: m.revenue,
            pessimisticRevenue: m.revenue,
            revenueLowerBound: m.revenue,
            revenueUpperBound: m.revenue,
            baselineExpenses: m.expenses,
            baselineCash: m.cashClosing,
            optimisticCash: m.cashClosing,
            pessimisticCash: m.cashClosing,
            cashLowerBound: m.cashClosing,
            cashUpperBound: m.cashClosing,
          }
        : {}),
    }));

    // Explicit Cash Collection & Payable Assumptions derived dynamically from snapshot
    const collectionEfficiencyPct = Math.round(
      snapshot.cashFlowAnalytics.avgCollectionEfficiencyPct
    );
    const overdueRecoveryPerMonth = Math.round(snapshot.overdueReceivables * 0.14);
    const payableSettlementRatioPct = 94;
    const gstFactor = snapshot.company.id === 'COMP-KPE' ? 1.18 : 1.12;

    const revTrendFit = fitLinearTrend(revHistory);
    const expTrendFit = fitLinearTrend(expHistory);
    const impliedRevGrowthPct =
      revTrendFit.mean > 0 ? +((revTrendFit.slope / revTrendFit.mean) * 100).toFixed(1) : 0;
    const impliedExpGrowthPct =
      expTrendFit.mean > 0 ? +((expTrendFit.slope / expTrendFit.mean) * 100).toFixed(1) : 0;

    const rollingRev = [...revHistory];
    const rollingExp = [...expHistory];

    let cashBase = snapshot.cashPosition.totalCash;
    let cashOpt = snapshot.cashPosition.totalCash;
    let cashPess = snapshot.cashPosition.totalCash;
    let cashLower = snapshot.cashPosition.totalCash;
    let cashUpper = snapshot.cashPosition.totalCash;

    let baselineRevenue3M = 0;
    let optimisticRevenue3M = 0;
    let pessimisticRevenue3M = 0;
    let revenueLower3M = 0;
    let revenueUpper3M = 0;
    let baselineExpenses3M = 0;

    const baseRevMae = Math.max(winner.comparison.revenueMae, Math.round(revTrendFit.mean * 0.03));

    futureLabels.forEach((lbl, idx) => {
      const step = idx + 1;
      const targetFiscalIdx = FORECAST_MONTH_INDICES[idx] ?? idx;

      let baseRev = 0;
      let baseExp = 0;
      if (selectedModel === 'SMA') {
        baseRev = Math.round(predictSma(rollingRev));
        baseExp = Math.round(predictSma(rollingExp));
      } else if (selectedModel === 'WMA') {
        baseRev = Math.round(predictWma(rollingRev));
        baseExp = Math.round(predictWma(rollingExp));
      } else if (selectedModel === 'Linear Trend') {
        baseRev = Math.round(predictLinear(revHistory, step));
        baseExp = Math.round(predictLinear(expHistory, step));
      } else {
        baseRev = Math.round(predictSeasonal(rollingRev, targetFiscalIdx, true));
        baseExp = Math.round(predictSeasonal(rollingExp, targetFiscalIdx, false));
      }

      rollingRev.push(baseRev);
      rollingExp.push(baseExp);

      // Historical-error-derived range (MAE * 1.28 * sqrt(step))
      const revBand = Math.round(baseRevMae * intervalMultiplier * Math.sqrt(step));
      const revLower = Math.max(0, baseRev - revBand);
      const revUpper = baseRev + revBand;

      // Scenario cases (explicit collection & conversion differences)
      const optRev = Math.round(baseRev + revBand * 0.75);
      const pessRev = Math.max(0, Math.round(baseRev - revBand * 0.85));

      const nonOpOutflow = Math.round(
        (snapshot.pnlRows.find((r) => r.id === 'pnl-da')?.actual || 0) /
          (snapshot.monthCount || 12) +
          (snapshot.gstSummary.netPayable / (snapshot.monthCount || 12)) * 0.45
      );

      const inflowBase = Math.round(
        baseRev * gstFactor * (collectionEfficiencyPct / 100) + overdueRecoveryPerMonth
      );
      const outflowBase = Math.round(
        baseExp * (payableSettlementRatioPct / 100) + nonOpOutflow
      );
      cashBase += inflowBase - outflowBase;

      const inflowOpt = Math.round(
        optRev * gstFactor * Math.min(0.98, (collectionEfficiencyPct + 4) / 100) +
          overdueRecoveryPerMonth * 1.4
      );
      const outflowOpt = Math.round(baseExp * 0.91 + nonOpOutflow * 0.92);
      cashOpt += inflowOpt - outflowOpt;

      const inflowPess = Math.round(
        pessRev * gstFactor * Math.max(0.78, (collectionEfficiencyPct - 6) / 100)
      );
      const outflowPess = Math.round(baseExp * 0.98 + nonOpOutflow * 1.08);
      cashPess += inflowPess - outflowPess;

      const cashErrSpread = Math.round(
        (baseRevMae * gstFactor * (collectionEfficiencyPct / 100) +
          winner.comparison.expenseMae * 0.9) *
          intervalMultiplier *
          Math.sqrt(step)
      );
      cashLower = cashBase - cashErrSpread;
      cashUpper = cashBase + cashErrSpread;

      baselineRevenue3M += baseRev;
      optimisticRevenue3M += optRev;
      pessimisticRevenue3M += pessRev;
      revenueLower3M += revLower;
      revenueUpper3M += revUpper;
      baselineExpenses3M += baseExp;

      series.push({
        label: lbl,
        isForecast: true,
        baselineRevenue: baseRev,
        optimisticRevenue: optRev,
        pessimisticRevenue: pessRev,
        revenueLowerBound: revLower,
        revenueUpperBound: revUpper,
        baselineExpenses: baseExp,
        baselineCash: cashBase,
        optimisticCash: cashOpt,
        pessimisticCash: cashPess,
        cashLowerBound: cashLower,
        cashUpperBound: cashUpper,
      });
    });

    const wape = winner.comparison.revenueWapePct;
    const confidenceNote =
      wape <= 7
        ? `${selectedModel} selected automatically with ${wape}% WAPE across ${holdoutCount}M walk-forward backtest (high historical stability).`
        : `${selectedModel} selected as lowest-error baseline (${wape}% WAPE across ${holdoutCount}M holdout); Q3/Q4 billing variance widens prediction interval.`;

    return {
      enabled: true,
      historyMonthsUsed: history.length,
      horizonMonths: 3,
      selectedModel,
      methodology: `Rolling ${holdoutCount}-month walk-forward backtesting compared ${availableModels.length} baseline models and auto-selected ${selectedModel} (lowest Revenue WAPE: ${wape}%). Prediction intervals derive from historical MAE × ${intervalMultiplier}√step.`,
      modelComparisons,
      backtestSteps: winner.steps,
      assumptions: {
        revenueGrowthRatePct: impliedRevGrowthPct,
        expenseInflationPct: impliedExpGrowthPct,
        collectionEfficiencyPct,
        overdueRecoveryPerMonth,
        payableSettlementRatioPct,
      },
      backtest: {
        holdoutMonths: holdoutCount,
        revenueMae: winner.comparison.revenueMae,
        revenueWapePct: winner.comparison.revenueWapePct,
        revenueMapePct: winner.comparison.revenueMapePct,
        expenseMae: winner.comparison.expenseMae,
        expenseWapePct: winner.comparison.expenseWapePct,
        expenseMapePct: winner.comparison.expenseMapePct,
        intervalMultiplier,
        confidenceNote,
      },
      series,
      totals: {
        baselineRevenue3M,
        optimisticRevenue3M,
        pessimisticRevenue3M,
        revenueLower3M,
        revenueUpper3M,
        baselineExpenses3M,
        projectedEndingCashBaseline: cashBase,
        projectedEndingCashOptimistic: cashOpt,
        projectedEndingCashPessimistic: cashPess,
        projectedEndingCashLower: cashLower,
        projectedEndingCashUpper: cashUpper,
      },
    };
  },
};
