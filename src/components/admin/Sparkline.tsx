import { buildSparklineGeometry } from "@/lib/domain/analytics";

export function Sparkline({
  id,
  values,
  stroke = "#58634f",
  width = 112,
  height = 36,
  ariaLabel,
  className = "",
}: {
  id: string;
  values: number[];
  stroke?: string;
  width?: number;
  height?: number;
  ariaLabel: string;
  className?: string;
}) {
  const { points, linePath, areaPath } = buildSparklineGeometry(values, width, height, 4, 4);
  if (points.length === 0) return null;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={ariaLabel}
      className={`shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.2" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="2.8" fill={stroke} />
    </svg>
  );
}

interface SparklineSeries {
  label: string;
  values: number[];
  stroke: string;
  dashed?: boolean;
  formatTooltip?: (value: number, label: string) => string;
}

export function SparklineAreaChart({
  id,
  labels,
  primary,
  secondary,
  ariaLabel,
}: {
  id: string;
  labels: string[];
  primary: SparklineSeries;
  secondary?: SparklineSeries;
  ariaLabel: string;
}) {
  const count = labels.length;
  const chartW = Math.max(520, count * 64);
  const chartH = 210;
  const padL = 36;
  const padR = 20;
  const padT = 24;
  const padB = 34;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const baselineY = padT + innerH;

  const allValues = [
    ...primary.values,
    ...(secondary ? secondary.values : []),
  ];
  const rawMax = Math.max(1, ...allValues);
  const yMax = Math.max(4, Math.ceil(rawMax / 2) * 2);
  const gridTicks = [0, 0.5, 1].map((r) => Math.round(yMax * r));

  function mapSeries(values: number[]) {
    const safeLen = Math.max(1, values.length - 1);
    const pts = values.map((val, idx) => {
      const x =
        values.length === 1
          ? padL + innerW / 2
          : padL + (innerW * idx) / safeLen;
      const y = padT + innerH - (val / yMax) * innerH;
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)), value: val };
    });
    const linePath = pts
      .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x} ${p.y}`)
      .join(" ");
    const areaPath =
      pts.length > 0
        ? `${linePath} L ${pts[pts.length - 1].x} ${baselineY} L ${pts[0].x} ${baselineY} Z`
        : "";
    return { pts, linePath, areaPath };
  }

  const pMapped = mapSeries(primary.values);
  const sMapped = secondary ? mapSeries(secondary.values) : null;

  return (
    <svg
      viewBox={`0 0 ${chartW} ${chartH}`}
      role="img"
      aria-label={ariaLabel}
      className={count > 7 ? "h-auto w-full min-w-[440px]" : "h-auto w-full"}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={primary.stroke} stopOpacity="0.18" />
          <stop offset="100%" stopColor={primary.stroke} stopOpacity="0.01" />
        </linearGradient>
      </defs>

      {gridTicks.map((tick) => {
        const y = padT + innerH - (tick / yMax) * innerH;
        return (
          <g key={tick}>
            <line
              x1={padL}
              x2={chartW - padR}
              y1={y}
              y2={y}
              stroke="#e9ebe3"
              strokeDasharray={tick === 0 ? undefined : "4 4"}
            />
            <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="11" fill="#5c5e55">
              {tick}
            </text>
          </g>
        );
      })}

      {pMapped.areaPath ? <path d={pMapped.areaPath} fill={`url(#${id})`} /> : null}

      {sMapped && sMapped.linePath ? (
        <path
          d={sMapped.linePath}
          fill="none"
          stroke={secondary!.stroke}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={secondary!.dashed ? "5 4" : undefined}
        />
      ) : null}

      {pMapped.linePath ? (
        <path
          d={pMapped.linePath}
          fill="none"
          stroke={primary.stroke}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}

      {sMapped
        ? sMapped.pts.map((pt, idx) => {
            const label = labels[idx] ?? "";
            const tip = secondary!.formatTooltip
              ? secondary!.formatTooltip(pt.value, label)
              : `${label}: ${pt.value} ${secondary!.label}`;
            return (
              <circle
                key={`s-${idx}`}
                cx={pt.x}
                cy={pt.y}
                r={pt.value > 0 ? 3.2 : 2}
                fill="#fffefa"
                stroke={secondary!.stroke}
                strokeWidth="1.8"
              >
                <title>{tip}</title>
              </circle>
            );
          })
        : null}

      {pMapped.pts.map((pt, idx) => {
        const label = labels[idx] ?? "";
        const tip = primary.formatTooltip
          ? primary.formatTooltip(pt.value, label)
          : `${label}: ${pt.value} ${primary.label}`;
        return (
          <g key={`p-${idx}`}>
            <circle
              cx={pt.x}
              cy={pt.y}
              r={pt.value > 0 ? 3.8 : 2.2}
              fill={primary.stroke}
              stroke="#fffefa"
              strokeWidth="1.4"
            >
              <title>{tip}</title>
            </circle>
            {pt.value > 0 ? (
              <text
                x={pt.x}
                y={Math.max(12, pt.y - 9)}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="600"
                fill="#292b27"
              >
                {pt.value}
              </text>
            ) : null}
          </g>
        );
      })}

      {labels.map((label, idx) => {
        const x =
          count === 1 ? padL + innerW / 2 : padL + (innerW * idx) / (count - 1);
        return (
          <text
            key={`lbl-${idx}-${label}`}
            x={x}
            y={chartH - 12}
            textAnchor="middle"
            fontSize="10.5"
            fill="#5c5e55"
          >
            {label}
          </text>
        );
      })}
    </svg>
  );
}
