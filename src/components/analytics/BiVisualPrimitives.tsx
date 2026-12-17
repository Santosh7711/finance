import React, { useMemo, useState } from 'react';
import { ArrowRight, FileSearch, Info } from 'lucide-react';
import {
  BiKeyFinding,
  BoxPlotStats,
  CorrelationMatrixData,
  SankeyLinkInput,
  SankeyNodeInput,
} from '../../services/biAnalyticsEngine';
import { formatINRCompact, formatPercent } from '../../utils/formatters';

// ============================================================================
// 1. Interactive SVG Sankey Diagram
// ============================================================================

interface SankeyDiagramProps {
  nodes: SankeyNodeInput[];
  links: SankeyLinkInput[];
  height?: number;
  onSelectNode?: (node: SankeyNodeInput) => void;
  onSelectLink?: (link: SankeyLinkInput) => void;
}

export const SankeyDiagram: React.FC<SankeyDiagramProps> = ({
  nodes,
  links,
  height = 380,
  onSelectNode,
  onSelectLink,
}) => {
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredLinkId, setHoveredLinkId] = useState<string | null>(null);

  const layout = useMemo(() => {
    const viewW = 920;
    const viewH = height;
    const padX = 24;
    const padY = 22;
    const nodeWidth = 18;

    const maxCol = Math.max(0, ...nodes.map((n) => n.column));
    const usableW = viewW - padX * 2 - nodeWidth - 150; // leave right space for final column labels
    const colX = (col: number) =>
      maxCol === 0 ? padX + 80 : padX + 95 + (col / maxCol) * usableW;

    // Group nodes by column
    const byCol = new Map<number, SankeyNodeInput[]>();
    nodes.forEach((n) => {
      if (n.value <= 0) return;
      const arr = byCol.get(n.column) ?? [];
      arr.push(n);
      byCol.set(n.column, arr);
    });

    // Compute scale based on the column with largest total value
    let maxColSum = 1;
    byCol.forEach((arr) => {
      const sum = arr.reduce((s, n) => s + n.value, 0);
      if (sum > maxColSum) maxColSum = sum;
    });

    const nodeGap = 14;
    const maxNodesInCol = Math.max(
      1,
      ...Array.from(byCol.values()).map((arr) => arr.length)
    );
    const availableH = viewH - padY * 2 - (maxNodesInCol - 1) * nodeGap;
    const pxPerUnit = Math.max(0.000001, availableH / maxColSum);

    interface PositionedNode extends SankeyNodeInput {
      x: number;
      y: number;
      h: number;
      outOffset: number;
      inOffset: number;
    }

    const nodeMap = new Map<string, PositionedNode>();
    byCol.forEach((arr, col) => {
      const totalH =
        arr.reduce((s, n) => s + Math.max(12, n.value * pxPerUnit), 0) +
        (arr.length - 1) * nodeGap;
      let curY = Math.max(padY, (viewH - totalH) / 2);
      const x = colX(col);
      arr.forEach((n) => {
        const h = Math.max(12, n.value * pxPerUnit);
        nodeMap.set(n.id, {
          ...n,
          x,
          y: curY,
          h,
          outOffset: 0,
          inOffset: 0,
        });
        curY += h + nodeGap;
      });
    });

    const positionedLinks = links
      .filter((l) => l.value > 0 && nodeMap.has(l.source) && nodeMap.has(l.target))
      .map((l) => {
        const src = nodeMap.get(l.source)!;
        const tgt = nodeMap.get(l.target)!;
        const srcThickness = Math.max(
          4,
          Math.min(src.h - src.outOffset, (l.value / (src.value || 1)) * src.h)
        );
        const tgtThickness = Math.max(
          4,
          Math.min(tgt.h - tgt.inOffset, (l.value / (tgt.value || 1)) * tgt.h)
        );
        const thickness = Math.max(4, (srcThickness + tgtThickness) / 2);

        const y1 = src.y + src.outOffset + srcThickness / 2;
        const y2 = tgt.y + tgt.inOffset + tgtThickness / 2;
        src.outOffset += srcThickness;
        tgt.inOffset += tgtThickness;

        const x1 = src.x + nodeWidth;
        const x2 = tgt.x;
        const cx = (x1 + x2) / 2;
        const path = `M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`;

        return {
          ...l,
          src,
          tgt,
          thickness,
          path,
        };
      });

    return {
      viewW,
      viewH,
      nodeWidth,
      maxCol,
      positionedNodes: Array.from(nodeMap.values()),
      positionedLinks,
    };
  }, [nodes, links, height]);

  const activeLink = layout.positionedLinks.find((l) => l.id === hoveredLinkId) ?? null;
  const activeNode = layout.positionedNodes.find((n) => n.id === hoveredNodeId) ?? null;

  return (
    <div className="space-y-2.5">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${layout.viewW} ${layout.viewH}`}
          className="w-full min-w-[680px] h-auto select-none"
          role="img"
          aria-label="Financial flow Sankey diagram"
        >
          {/* Ribbons */}
          {layout.positionedLinks.map((lnk) => {
            const isRelated =
              hoveredLinkId === lnk.id ||
              hoveredNodeId === lnk.source ||
              hoveredNodeId === lnk.target;
            const isDimmed = Boolean((hoveredLinkId || hoveredNodeId) && !isRelated);

            return (
              <path
                key={lnk.id}
                d={lnk.path}
                fill="none"
                stroke={lnk.color}
                strokeWidth={lnk.thickness}
                strokeOpacity={isRelated ? 0.56 : isDimmed ? 0.1 : 0.28}
                className="transition-opacity duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredLinkId(lnk.id)}
                onMouseLeave={() => setHoveredLinkId(null)}
                onClick={() => onSelectLink?.(lnk)}
              />
            );
          })}

          {/* Nodes & Labels */}
          {layout.positionedNodes.map((n) => {
            const isHighlighted =
              hoveredNodeId === n.id ||
              (activeLink && (activeLink.source === n.id || activeLink.target === n.id));
            const isDimmed = Boolean((hoveredNodeId || hoveredLinkId) && !isHighlighted);
            const labelOnLeft = n.column === 0;

            return (
              <g
                key={n.id}
                style={{ opacity: isDimmed ? 0.45 : 1 }}
                className="transition-opacity duration-150 cursor-pointer"
                onMouseEnter={() => setHoveredNodeId(n.id)}
                onMouseLeave={() => setHoveredNodeId(null)}
                onClick={() => onSelectNode?.(n)}
              >
                <rect
                  x={n.x}
                  y={n.y}
                  width={layout.nodeWidth}
                  height={n.h}
                  rx={4}
                  fill={n.color}
                  stroke={isHighlighted ? '#14243A' : '#FFFFFF'}
                  strokeWidth={isHighlighted ? 2 : 1}
                />
                <text
                  x={labelOnLeft ? n.x - 8 : n.x + layout.nodeWidth + 8}
                  y={n.y + n.h / 2 - 4}
                  textAnchor={labelOnLeft ? 'end' : 'start'}
                  fill="#14243A"
                  fontSize="11.5"
                  fontWeight="600"
                >
                  {n.label}
                </text>
                <text
                  x={labelOnLeft ? n.x - 8 : n.x + layout.nodeWidth + 8}
                  y={n.y + n.h / 2 + 11}
                  textAnchor={labelOnLeft ? 'end' : 'start'}
                  fill="#64748B"
                  fontSize="10.5"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {formatINRCompact(n.value, 1)}
                  {n.subtitle ? ` · ${n.subtitle}` : ''}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Interactive Status Strip */}
      <div className="px-3.5 py-2 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2 text-xs">
        {activeLink ? (
          <div className="flex flex-wrap items-center gap-2 text-[#14243A]">
            <span className="font-semibold">{activeLink.src.label}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#64748B]" />
            <span className="font-semibold">{activeLink.tgt.label}</span>
            <span className="font-mono-num font-bold text-[#2563EB]">
              {formatINRCompact(activeLink.value)}
            </span>
            <span className="text-[#64748B] font-mono-num">
              ({formatPercent((activeLink.value / (activeLink.src.value || 1)) * 100)} of source)
            </span>
          </div>
        ) : activeNode ? (
          <div className="flex flex-wrap items-center gap-2 text-[#14243A]">
            <span className="font-semibold">{activeNode.label}:</span>
            <span className="font-mono-num font-bold text-[#2563EB]">
              {formatINRCompact(activeNode.value)}
            </span>
            {activeNode.subtitle && (
              <span className="text-[#64748B]">({activeNode.subtitle})</span>
            )}
          </div>
        ) : (
          <span className="text-[#64748B]">
            Hover over any node or flow ribbon to inspect exact ₹ amounts and flow share.
          </span>
        )}
        <span className="text-[11px] text-[#64748B]">Proportional flow diagram</span>
      </div>
    </div>
  );
};

// ============================================================================
// 2. Interactive SVG Box Plot (Min, Q1, Median, Q3, Max + Outliers)
// ============================================================================

interface BoxPlotChartProps {
  stats: BoxPlotStats;
  accentColor?: string;
  onSelectOutlier?: (outlier: BoxPlotStats['outliers'][number]) => void;
}

export const BoxPlotChart: React.FC<BoxPlotChartProps> = ({
  stats,
  accentColor = '#2563EB',
  onSelectOutlier,
}) => {
  const [hoveredOutlier, setHoveredOutlier] = useState<BoxPlotStats['outliers'][number] | null>(
    null
  );

  const fmt = (v: number) =>
    stats.unit === 'INR' ? formatINRCompact(v, 1) : `${Math.round(v)}d`;

  const allVals = [
    stats.min,
    stats.q1,
    stats.median,
    stats.q3,
    stats.max,
    ...stats.outliers.map((o) => o.value),
  ];
  const rawMin = allVals.length ? Math.min(...allVals) : 0;
  const rawMax = allVals.length ? Math.max(...allVals) : 1;
  const domainMin = Math.max(0, rawMin - (rawMax - rawMin) * 0.08);
  const domainMax = rawMax + (rawMax - rawMin) * 0.08 || 1;
  const span = domainMax - domainMin || 1;

  const viewW = 540;
  const viewH = 112;
  const padL = 24;
  const padR = 24;
  const trackW = viewW - padL - padR;
  const toX = (val: number) => padL + ((val - domainMin) / span) * trackW;

  const xMin = toX(stats.min);
  const xQ1 = toX(stats.q1);
  const xMed = toX(stats.median);
  const xMean = toX(stats.mean);
  const xQ3 = toX(stats.q3);
  const xMax = toX(stats.max);

  return (
    <div className="p-4 rounded-xl border border-[#E4E8EF] bg-white space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-semibold text-[#14243A]">{stats.label}</h4>
          <span className="text-[11px] text-[#64748B]">
            n = {stats.count} records · IQR {fmt(stats.iqr)} · {stats.outliers.length} outlier(s)
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num text-[#64748B]">
          <span>
            Median <strong className="text-[#14243A]">{fmt(stats.median)}</strong>
          </span>
          <span>
            Mean <strong className="text-[#2563EB]">{fmt(stats.mean)}</strong>
          </span>
        </div>
      </div>

      <svg
        viewBox={`0 0 ${viewW} ${viewH}`}
        className="w-full h-28 select-none"
        role="img"
        aria-label={`Box plot for ${stats.label}`}
      >
        {/* Baseline grid */}
        <line x1={padL} y1={84} x2={viewW - padR} y2={84} stroke="#E4E8EF" strokeWidth={1} />

        {/* Whisker line */}
        <line
          x1={xMin}
          y1={46}
          x2={xMax}
          y2={46}
          stroke="#64748B"
          strokeWidth={1.75}
          strokeDasharray="3 2"
        />
        {/* Min & Max caps */}
        <line x1={xMin} y1={34} x2={xMin} y2={58} stroke="#64748B" strokeWidth={2} />
        <line x1={xMax} y1={34} x2={xMax} y2={58} stroke="#64748B" strokeWidth={2} />

        {/* IQR Box (Q1 to Q3) */}
        <rect
          x={xQ1}
          y={26}
          width={Math.max(4, xQ3 - xQ1)}
          height={40}
          rx={4}
          fill={accentColor}
          fillOpacity={0.16}
          stroke={accentColor}
          strokeWidth={2}
        />

        {/* Median line */}
        <line x1={xMed} y1={24} x2={xMed} y2={68} stroke="#14243A" strokeWidth={2.5} />

        {/* Mean diamond */}
        <polygon
          points={`${xMean},39 ${xMean + 6},46 ${xMean},53 ${xMean - 6},46`}
          fill="#0891B2"
          stroke="#FFFFFF"
          strokeWidth={1}
        />

        {/* IQR Outliers */}
        {stats.outliers.map((out) => {
          const cx = toX(out.value);
          return (
            <circle
              key={out.id}
              cx={cx}
              cy={46}
              r={hoveredOutlier?.id === out.id ? 6 : 4.5}
              fill="#E05260"
              stroke="#FFFFFF"
              strokeWidth={1.5}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredOutlier(out)}
              onMouseLeave={() => setHoveredOutlier(null)}
              onClick={() => onSelectOutlier?.(out)}
            />
          );
        })}

        {/* Axis labels */}
        <text x={xMin} y={99} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          Min {fmt(stats.min)}
        </text>
        <text x={xMed} y={16} textAnchor="middle" fill="#14243A" fontSize="10" fontWeight="600" fontFamily="JetBrains Mono, monospace">
          Med {fmt(stats.median)}
        </text>
        <text x={xMax} y={99} textAnchor="middle" fill="#64748B" fontSize="9.5" fontFamily="JetBrains Mono, monospace">
          Max {fmt(stats.max)}
        </text>
      </svg>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B] pt-1 border-t border-[#E4E8EF]">
        <span>
          Q1: <strong className="font-mono-num text-[#14243A]">{fmt(stats.q1)}</strong> · Q3:{' '}
          <strong className="font-mono-num text-[#14243A]">{fmt(stats.q3)}</strong>
        </span>
        {hoveredOutlier ? (
          <span className="text-[#E05260] font-medium">
            Outlier: {hoveredOutlier.label} ({fmt(hoveredOutlier.value)})
          </span>
        ) : stats.outliers.length > 0 ? (
          <span className="text-[#E05260]">
            Click red dot to inspect {stats.outliers.length} IQR outlier(s)
          </span>
        ) : (
          <span>No statistical IQR outliers</span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 3. Pearson Correlation Heatmap Matrix
// ============================================================================

interface CorrelationHeatmapProps {
  matrix: CorrelationMatrixData;
}

export const CorrelationHeatmap: React.FC<CorrelationHeatmapProps> = ({ matrix }) => {
  const [hoveredCell, setHoveredCell] = useState<{
    rowLabel: string;
    colLabel: string;
    r: number;
  } | null>(null);

  const cellColor = (r: number, isDiag: boolean): { bg: string; text: string } => {
    if (isDiag) return { bg: '#14243A', text: '#FFFFFF' };
    if (r >= 0.7) return { bg: '#2563EB', text: '#FFFFFF' };
    if (r >= 0.35) return { bg: '#DBEAFE', text: '#1E3A8A' };
    if (r <= -0.7) return { bg: '#E05260', text: '#FFFFFF' };
    if (r <= -0.35) return { bg: '#FEE2E2', text: '#991B1B' };
    return { bg: '#F8FAFC', text: '#475569' };
  };

  const interpret = (r: number) => {
    const abs = Math.abs(r);
    if (abs >= 0.8) return r > 0 ? 'Strong positive association' : 'Strong inverse association';
    if (abs >= 0.45) return r > 0 ? 'Moderate positive association' : 'Moderate inverse association';
    return 'Weak or non-linear association';
  };

  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse min-w-[520px]">
          <thead>
            <tr>
              <th className="p-2 text-left text-[11px] font-medium text-[#64748B]">Metric</th>
              {matrix.variables.map((col) => (
                <th
                  key={col.key}
                  className="p-2 text-center text-[11px] font-semibold text-[#14243A] whitespace-nowrap"
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {matrix.variables.map((row) => (
              <tr key={row.key}>
                <td className="p-2 font-semibold text-[#14243A] whitespace-nowrap">
                  {row.label}
                </td>
                {matrix.variables.map((col) => {
                  const found = matrix.cells.find(
                    (c) => c.rowKey === row.key && c.colKey === col.key
                  );
                  const r = found?.r ?? 0;
                  const isDiag = row.key === col.key;
                  const style = cellColor(r, isDiag);

                  return (
                    <td key={col.key} className="p-1">
                      <div
                        onMouseEnter={() =>
                          setHoveredCell({ rowLabel: row.label, colLabel: col.label, r })
                        }
                        onMouseLeave={() => setHoveredCell(null)}
                        style={{ backgroundColor: style.bg, color: style.text }}
                        className="h-9 rounded-lg flex items-center justify-center font-mono-num font-semibold text-xs border border-[#E4E8EF]/70 transition-transform hover:scale-[1.03]"
                      >
                        {r.toFixed(2)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="px-3.5 py-2 rounded-lg bg-[#F5F7FA] border border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 text-[#64748B]">
          <Info className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
          <span>{matrix.scopeNote}</span>
        </span>
        {hoveredCell && (
          <span className="font-semibold text-[#14243A]">
            {hoveredCell.rowLabel} × {hoveredCell.colLabel}: r = {hoveredCell.r.toFixed(2)} (
            {interpret(hoveredCell.r)})
          </span>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// 4. Compact Key Findings Strip (3–5 Dynamic Findings per Tab)
// ============================================================================

interface KeyFindingsPanelProps {
  findings: BiKeyFinding[];
  onInspectFinding: (finding: BiKeyFinding) => void;
  onInspectCustomer?: (customerId: string) => void;
}

export const KeyFindingsPanel: React.FC<KeyFindingsPanelProps> = ({
  findings,
  onInspectFinding,
  onInspectCustomer,
}) => {
  return (
    <section className="card-surface p-5 space-y-3.5" aria-label="Calculated key findings">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-medium text-[#64748B]">
            Deterministic Financial &amp; CRM Signal Detection
          </span>
          <h2 className="text-[15px] font-semibold text-[#14243A]">
            Key Findings &amp; Recommended Actions ({findings.length})
          </h2>
        </div>
        <span className="text-[11px] text-[#64748B]">
          Click any finding&apos;s evidence link to inspect supporting records
        </span>
      </div>

      <div
        className={`grid grid-cols-1 ${
          findings.length === 3 ? 'lg:grid-cols-3' : 'md:grid-cols-2'
        } gap-3.5`}
      >
        {findings.map((f) => {
          const toneColor =
            f.tone === 'positive'
              ? 'text-[#059669]'
              : f.tone === 'warning'
              ? 'text-[#D97706]'
              : f.tone === 'risk'
              ? 'text-[#E05260]'
              : 'text-[#2563EB]';
          const dotColor =
            f.tone === 'positive'
              ? 'bg-[#059669]'
              : f.tone === 'warning'
              ? 'bg-[#F59E0B]'
              : f.tone === 'risk'
              ? 'bg-[#E05260]'
              : 'bg-[#2563EB]';

          return (
            <article
              key={f.id}
              className="p-4 rounded-xl border border-[#E4E8EF] bg-[#F5F7FA]/60 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
                    <span className={`w-2 h-2 rounded-full ${dotColor}`} />
                    {f.sourceSystem}
                  </span>
                </div>
                <h3 className={`text-xs sm:text-[13px] font-semibold leading-snug ${toneColor}`}>
                  {f.title}
                </h3>
                <p className="text-xs text-[#14243A] leading-relaxed">{f.observation}</p>
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  <strong className="text-[#14243A]">Comparison:</strong> {f.comparison}
                </p>
                <p className="text-[11px] text-[#64748B] leading-relaxed">
                  <strong className="text-[#14243A]">Impact:</strong> {f.impact}
                </p>
                <p className="text-[11px] text-[#14243A] leading-relaxed">
                  <strong className="text-[#2563EB]">Action:</strong> {f.action}
                </p>
              </div>

              <div className="pt-2.5 border-t border-[#E4E8EF] flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onInspectFinding(f)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  <FileSearch className="w-3.5 h-3.5" />
                  <span>Inspect Supporting Records ({f.drillRows.length})</span>
                </button>
                {f.customerId && onInspectCustomer && (
                  <button
                    type="button"
                    onClick={() => onInspectCustomer(f.customerId!)}
                    className="text-[11px] font-medium text-[#14243A] hover:text-[#2563EB] cursor-pointer"
                  >
                    Customer 360° →
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
