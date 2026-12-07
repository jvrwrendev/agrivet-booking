import React, { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
  Text as SvgText,
} from "react-native-svg";
import { colors } from "@/theme";
import { Text } from "@/components/ui/text";
import type { SalesAnalyticsPoint } from "@/types/analytics";
import { formatCurrency } from "@/lib/utils";

interface SalesLineChartProps {
  points: SalesAnalyticsPoint[];
}

const CHART_HEIGHT = 168;
const PADDING = { top: 14, right: 10, bottom: 26, left: 46 };
const GRID_STEPS = 3;

interface PlottedPoint {
  x: number;
  y: number;
  point: SalesAnalyticsPoint;
}

function niceCeiling(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step =
    normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function compactCurrency(value: number): string {
  if (value >= 1_000_000) {
    return `₱${(value / 1_000_000).toFixed(value % 1_000_000 === 0 ? 0 : 1)}M`;
  }
  if (value >= 1_000) {
    return `₱${(value / 1_000).toFixed(value % 1_000 === 0 ? 0 : 1)}k`;
  }
  return `₱${Math.round(value)}`;
}

/** Catmull-Rom smoothed cubic path through the supplied points. */
function smoothPath(points: PlottedPoint[]): string {
  const first = points[0];
  if (!first) return "";
  if (points.length === 1) return `M ${first.x} ${first.y}`;

  let path = `M ${first.x} ${first.y}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const previous = points[index - 1] ?? points[index];
    const current = points[index];
    const next = points[index + 1];
    const after = points[index + 2] ?? next;
    if (!previous || !current || !next || !after) continue;

    const control1X = current.x + (next.x - previous.x) / 6;
    const control1Y = current.y + (next.y - previous.y) / 6;
    const control2X = next.x - (after.x - current.x) / 6;
    const control2Y = next.y - (after.y - current.y) / 6;
    path += ` C ${control1X} ${control1Y}, ${control2X} ${control2Y}, ${next.x} ${next.y}`;
  }
  return path;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function SalesLineChart({ points }: SalesLineChartProps) {
  const [width, setWidth] = useState(0);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [animation] = useState(() => new Animated.Value(0));

  useEffect(() => {
    animation.setValue(0);
    const transition = Animated.timing(animation, {
      toValue: 1,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    transition.start();
    return () => transition.stop();
  }, [animation]);

  const onLayout = (event: LayoutChangeEvent) => {
    setWidth(event.nativeEvent.layout.width);
  };

  const geometry = useMemo(() => {
    if (width <= 0 || points.length === 0) return null;

    const plotWidth = Math.max(width - PADDING.left - PADDING.right, 1);
    const plotHeight = CHART_HEIGHT - PADDING.top - PADDING.bottom;
    const baseline = PADDING.top + plotHeight;
    const maxValue = niceCeiling(
      points.reduce((max, point) => Math.max(max, point.sales), 0)
    );

    const plotted: PlottedPoint[] = points.map((point, index) => {
      const ratio = points.length === 1 ? 0.5 : index / (points.length - 1);
      const x = PADDING.left + ratio * plotWidth;
      const y = baseline - (point.sales / maxValue) * plotHeight;
      return { x, y, point };
    });

    return { plotWidth, plotHeight, baseline, maxValue, plotted };
  }, [points, width]);

  const linePath = geometry ? smoothPath(geometry.plotted) : "";
  const first = geometry?.plotted[0];
  const last = geometry?.plotted[geometry.plotted.length - 1];
  const areaPath =
    geometry && first && last
      ? `${linePath} L ${last.x} ${geometry.baseline} L ${first.x} ${geometry.baseline} Z`
      : "";

  const active = activeIndex != null ? geometry?.plotted[activeIndex] : null;

  return (
    <View style={{ height: CHART_HEIGHT }} onLayout={onLayout}>
      {geometry ? (
        <Animated.View
          style={{
            flex: 1,
            opacity: animation,
            transform: [
              {
                translateY: animation.interpolate({
                  inputRange: [0, 1],
                  outputRange: [8, 0],
                }),
              },
            ],
          }}
        >
          <Svg width={width} height={CHART_HEIGHT}>
            <Defs>
              <LinearGradient id="salesArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.primary} stopOpacity={0.18} />
                <Stop offset="1" stopColor={colors.primary} stopOpacity={0.01} />
              </LinearGradient>
            </Defs>

            {Array.from({ length: GRID_STEPS }).map((_, index) => {
              const ratio = index / (GRID_STEPS - 1);
              const y = PADDING.top + geometry.plotHeight * ratio;
              const value = geometry.maxValue * (1 - ratio);
              return (
                <React.Fragment key={`grid-${index}`}>
                  <Line
                    x1={PADDING.left}
                    y1={y}
                    x2={PADDING.left + geometry.plotWidth}
                    y2={y}
                    stroke={colors.border}
                    strokeWidth={1}
                    strokeDasharray={index === GRID_STEPS - 1 ? undefined : "3 4"}
                  />
                  <SvgText
                    x={PADDING.left - 8}
                    y={y + 3}
                    fontSize={9}
                    fill={colors.textSecondary}
                    textAnchor="end"
                  >
                    {compactCurrency(value)}
                  </SvgText>
                </React.Fragment>
              );
            })}

            {areaPath ? <Path d={areaPath} fill="url(#salesArea)" /> : null}
            {linePath ? (
              <Path
                d={linePath}
                fill="none"
                stroke={colors.primary}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}

            {geometry.plotted.map((plotted, index) => {
              const isActive = index === activeIndex;
              return (
                <Circle
                  key={`marker-${plotted.point.date}-${index}`}
                  cx={plotted.x}
                  cy={plotted.y}
                  r={isActive ? 5.5 : 3.5}
                  fill={isActive ? colors.primary : colors.card}
                  stroke={colors.primary}
                  strokeWidth={2}
                />
              );
            })}
          </Svg>

          <View
            pointerEvents="box-none"
            style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }}
          >
            {geometry.plotted.map((plotted, index) => (
              <Pressable
                key={`hit-${plotted.point.date}-${index}`}
                onPress={() => setActiveIndex(isActiveIndex(index) ? null : index)}
                accessibilityRole="button"
                accessibilityLabel={`${plotted.point.label}: ${formatCurrency(plotted.point.sales)}, ${plotted.point.orders} completed orders`}
                style={{
                  position: "absolute",
                  left: clamp(plotted.x - 16, 0, width - 32),
                  top: clamp(plotted.y - 16, 0, CHART_HEIGHT - 32),
                  width: 32,
                  height: 32,
                }}
              />
            ))}
          </View>

          {active ? (
            <View
              pointerEvents="none"
              style={{
                position: "absolute",
                left: clamp(active.x - 64, 4, Math.max(width - 132, 4)),
                top: clamp(active.y - 68, 0, CHART_HEIGHT - 62),
                width: 128,
              }}
              className="rounded-xl border border-border bg-card px-3 py-2"
            >
              <Text variant="small" weight="semibold">
                {active.point.label}
              </Text>
              <Text variant="small" weight="semibold" tone="primary" className="mt-0.5">
                {formatCurrency(active.point.sales)}
              </Text>
              <Text variant="small" tone="muted" className="mt-0.5">
                {active.point.orders} completed order
                {active.point.orders === 1 ? "" : "s"}
              </Text>
            </View>
          ) : null}

          {geometry.plotted.map((plotted, index) => (
            <View
              key={`label-${plotted.point.date}-${index}`}
              pointerEvents="none"
              style={{
                position: "absolute",
                left: clamp(plotted.x - 22, 0, Math.max(width - 44, 0)),
                top: geometry.baseline + 6,
                width: 44,
              }}
            >
              <Text
                variant="small"
                tone="muted"
                className="text-center"
                style={{ fontSize: 9 }}
              >
                {plotted.point.label}
              </Text>
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );

  function isActiveIndex(index: number): boolean {
    return activeIndex === index;
  }
}
