import { useLayoutEffect, useRef, useState } from "react";
import { layoutChart, markerAt, slicePath } from "./layout";
import { ShapeGlyph } from "./shapes";
import { formatLong } from "../model/dates";
import type { Graph } from "../model/types";

interface ChartViewProps {
  graph: Graph;
  today: string;
  focusDate?: string | null;
  selectedMarkerId: string | null;
  onPoint: (seriesId: string, pointId: string) => void;
  onToggleSeries: (seriesId: string) => void;
  onBackground: () => void;
  onLayout?: () => void;
}

export function ChartView({ graph, today, focusDate, selectedMarkerId, onPoint, onToggleSeries, onBackground, onLayout }: ChartViewProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    onLayout?.();
  }, [onLayout, size.width, size.height, graph]);

  const layout = layoutChart(graph, today, size.width, size.height, focusDate);
  const filterId = `glow-${graph.id}`;

  return (
    <div className="chart-block">
      <div className="chart-wrap" ref={ref}>
        {size.width > 0 && (
          <svg
            className="chart"
            width={size.width}
            height={size.height}
            viewBox={`0 0 ${size.width} ${size.height}`}
            role="img"
            aria-label={`${graph.name} chart`}
          >
            <defs>
              <filter id={filterId} x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.6" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              {layout.areas.map((area) => (
                <linearGradient key={area.seriesId} id={`fill-${graph.id}-${area.seriesId}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={area.color} stopOpacity="0.42" />
                  <stop offset="100%" stopColor={area.color} stopOpacity="0.02" />
                </linearGradient>
              ))}
            </defs>
            <rect
              data-testid="chart-bg"
              x={0}
              y={0}
              width={size.width}
              height={size.height}
              fill="transparent"
              onClick={onBackground}
            />
            {layout.yTicks.map((tick) => (
              <g key={`y-${tick.y}`}>
                <line x1={layout.plot.left} x2={layout.plot.left + layout.plot.width} y1={tick.y} y2={tick.y} stroke="var(--grid)" />
                <text x={layout.plot.left - 8} y={tick.y + 4} textAnchor="end" className="tick">
                  {tick.label}
                </text>
              </g>
            ))}
            {layout.xTicks.map((tick, index) => (
              <text key={`x-${index}`} x={tick.x} y={size.height - 10} textAnchor="middle" className="tick">
                {tick.label}
              </text>
            ))}
            {layout.areas.map((area) => (
              <path key={area.seriesId} d={area.d} fill={`url(#fill-${graph.id}-${area.seriesId})`} />
            ))}
            {layout.bars.map((bar) => (
              <rect
                key={`${bar.seriesId}-${bar.pointId}`}
                x={bar.x}
                y={bar.y}
                width={bar.width}
                height={bar.height}
                rx={3}
                fill={bar.color}
                opacity={bar.projection ? 0.55 : 0.92}
                stroke={bar.projection ? bar.color : "none"}
                strokeDasharray={bar.projection ? "3 2" : undefined}
              />
            ))}
            {layout.segments.map((segment, index) => (
              <line
                key={`${segment.seriesId}-${index}`}
                x1={segment.x1}
                y1={segment.y1}
                x2={segment.x2}
                y2={segment.y2}
                stroke={segment.color}
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeDasharray={segment.dashed ? "6 5" : undefined}
                filter={`url(#${filterId})`}
              />
            ))}
            {layout.slices.map((slice) => (
              <path
                key={slice.seriesId}
                d={slicePath(layout.donut.cx, layout.donut.cy, layout.donut.outer, layout.donut.inner, slice.start, slice.end)}
                fill={slice.color}
              />
            ))}
            {layout.donut.date && layout.slices.length > 0 && (
              <text x={layout.donut.cx} y={layout.donut.cy} textAnchor="middle" className="donut-label">
                <tspan x={layout.donut.cx} dy="-0.2em">
                  {formatLong(layout.donut.date)}
                </tspan>
              </text>
            )}
            {layout.points.map((point) => {
              const marker = graph.markers.find((item) => item.seriesId === point.seriesId && item.pointId === point.pointId);
              if (marker) return null;
              if (point.projection) {
                return (
                  <circle
                    key={point.pointId}
                    cx={point.x}
                    cy={point.y}
                    r={4.5}
                    fill="none"
                    stroke={point.color}
                    strokeDasharray="2 2"
                  />
                );
              }
              return <circle key={point.pointId} cx={point.x} cy={point.y} r={3.5} fill={point.color} />;
            })}
            {graph.markers.map((marker) => {
              const point = markerAt(layout.points, marker);
              if (!point) return null;
              const selected = marker.id === selectedMarkerId;
              return (
                <g key={marker.id} transform={`translate(${point.x} ${point.y})`} data-marker-anchor={marker.id} filter={`url(#${filterId})`}>
                  {selected && <circle r={marker.size * 0.78} fill="none" stroke="var(--accent)" strokeWidth={1.25} opacity={0.9} />}
                  <ShapeGlyph shape={marker.shape} size={marker.size} color={marker.color} />
                </g>
              );
            })}
            {graph.chartType !== "bar" &&
              layout.points.map((point) => (
                <circle
                  key={`hit-${point.pointId}`}
                  data-testid="point-hit"
                  data-series={point.seriesId}
                  data-point={point.pointId}
                  cx={point.x}
                  cy={point.y}
                  r={14}
                  fill="transparent"
                  pointerEvents="all"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPoint(point.seriesId, point.pointId);
                  }}
                />
              ))}
            {graph.chartType === "bar" &&
              layout.bars.map((bar) => (
                <rect
                  key={`hit-${bar.pointId}`}
                  data-testid="point-hit"
                  data-series={bar.seriesId}
                  data-point={bar.pointId}
                  x={bar.x}
                  y={bar.y}
                  width={Math.max(bar.width, 16)}
                  height={bar.height}
                  fill="transparent"
                  pointerEvents="all"
                  onClick={(event) => {
                    event.stopPropagation();
                    onPoint(bar.seriesId, bar.pointId);
                  }}
                />
              ))}
          </svg>
        )}
        {layout.empty && <p className="chart-empty">{layout.empty}</p>}
      </div>
      <div className="legend" role="list">
        {graph.series.map((series) => (
          <button
            key={series.id}
            type="button"
            role="listitem"
            className="legend-item"
            data-testid="legend-item"
            aria-pressed={series.visible}
            onClick={() => onToggleSeries(series.id)}
          >
            <span className="swatch" style={{ background: series.color, opacity: series.visible ? 1 : 0.35 }} />
            <span>{series.name}</span>
            {series.unit && <span className="unit">{series.unit}</span>}
          </button>
        ))}
      </div>
      {layout.hasProjection && (
        <p className="projection-note" data-testid="projection-note">
          Dashed marks dates after today. Those readings are projections.
        </p>
      )}
    </div>
  );
}
