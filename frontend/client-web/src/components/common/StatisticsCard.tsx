import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface StatisticsCardProps {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  trend?: {
    value: number;
    label?: string;
    direction?: "up" | "down";
  };
  /** Small marker rendered next to the label — e.g. a "Sample data" chip. */
  badge?: ReactNode;
  hint?: string;
  to?: string;
  className?: string;
}

export function StatisticsCard({
  label,
  value,
  icon,
  trend,
  badge,
  hint,
  to,
  className,
}: StatisticsCardProps) {
  const trendPositive = trend?.direction === "up";
  const card = (
    <Card
      className={cn(
        "h-full bg-card",
        to && "transition-colors hover:border-primary/30 hover:bg-primary-light/20",
        className,
      )}
    >
      <CardContent className="flex h-full items-center p-5">
        <div className="flex w-full items-center gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-primary-dark">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {label}
              </span>
              {badge}
            </div>
            <div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
              {value}
            </div>
            <div className="min-h-[16px] text-xs text-muted-foreground line-clamp-1">
              {hint ?? "\u00A0"}
            </div>
          </div>
        </div>
        {trend && (
          <div
            className={cn(
              "mt-3 flex items-center gap-1 text-xs",
              trendPositive ? "text-success" : "text-destructive"
            )}
          >
            {trendPositive ? (
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
            ) : (
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden />
            )}
            <span className="font-medium tabular-nums">
              {trend.value > 0 ? "+" : ""}
              {trend.value}%
            </span>
            {trend.label && (
              <span className="text-muted-foreground">{trend.label}</span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );

  if (to) {
    return (
      <Link to={to} className="block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {card}
      </Link>
    );
  }

  return card;
}
