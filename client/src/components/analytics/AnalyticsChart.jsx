function AnalyticsChart({ title, data = [], valueKey, color = "#073763" }) {
  const width = 680;
  const height = 220;
  const padding = { top: 16, right: 12, bottom: 30, left: 44 };
  const values = data.map((item) => Number(item[valueKey] || 0));
  const max = Math.max(1, ...values);
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const points = values.map((value, index) => {
    const x = padding.left + (values.length < 2
      ? plotWidth / 2
      : (index / (values.length - 1)) * plotWidth);
    const y = padding.top + plotHeight - (value / max) * plotHeight;
    return { x, y, value };
  });
  const line = points.map(({ x, y }, index) =>
    `${index === 0 ? "M" : "L"} ${x} ${y}`
  ).join(" ");
  const area = points.length
    ? `${line} L ${points[points.length - 1].x} ${padding.top + plotHeight} L ${points[0].x} ${padding.top + plotHeight} Z`
    : "";
  const firstDate = data[0]?.date;
  const lastDate = data[data.length - 1]?.date;
  const total = values.reduce((sum, value) => sum + value, 0);

  return (
    <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold text-slate-900">{title}</h3>
          <p className="mt-1 text-sm text-slate-500">
            {total.toLocaleString()} in selected period
          </p>
        </div>
      </div>
      {points.length ? (
        <div className="overflow-hidden">
          <svg
            role="img"
            aria-label={`${title} trend chart`}
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full"
          >
            <line
              x1={padding.left}
              y1={padding.top + plotHeight}
              x2={width - padding.right}
              y2={padding.top + plotHeight}
              stroke="#e2e8f0"
            />
            <text x="4" y={padding.top + 5} fill="#64748b" fontSize="11">
              {max.toLocaleString()}
            </text>
            <text x="4" y={padding.top + plotHeight} fill="#64748b" fontSize="11">
              0
            </text>
            <path d={area} fill={color} fillOpacity="0.1" />
            <path d={line} fill="none" stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
            {points.length < 40 && points.map((point, index) => (
              <circle
                key={`${data[index].date}-${index}`}
                cx={point.x}
                cy={point.y}
                r="3.5"
                fill="white"
                stroke={color}
                strokeWidth="2"
              >
                <title>{`${data[index].date}: ${point.value}`}</title>
              </circle>
            ))}
            <text x={padding.left} y={height - 5} fill="#64748b" fontSize="11">
              {firstDate}
            </text>
            <text x={width - padding.right} y={height - 5} textAnchor="end" fill="#64748b" fontSize="11">
              {lastDate}
            </text>
          </svg>
        </div>
      ) : (
        <div className="grid h-40 place-items-center rounded-xl bg-slate-50 text-sm text-slate-500">
          No activity recorded in this period yet.
        </div>
      )}
    </section>
  );
}

export default AnalyticsChart;
