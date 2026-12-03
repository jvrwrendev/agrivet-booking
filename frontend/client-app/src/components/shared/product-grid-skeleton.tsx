import React from "react";
import { View } from "react-native";
import { cn } from "@/lib/utils";

function SkeletonBlock({
  className,
  style,
}: {
  className?: string;
  style?: object;
}) {
  return <View className={cn("rounded-md bg-secondary/70", className)} style={style} />;
}

function ProductCardSkeleton() {
  return (
    <View className="flex-1 overflow-hidden rounded-2xl border border-border/80 bg-card">
      <View className="w-full bg-secondary/50" style={{ aspectRatio: 1 }} />
      <View className="px-3 pb-3 pt-2.5">
        <SkeletonBlock className="h-4 w-full" />
        <SkeletonBlock className="mt-1.5 h-4 w-3/4" />
        <SkeletonBlock className="mt-2 h-3 w-20" />
        <SkeletonBlock className="mt-3 h-5 w-24" />
        <SkeletonBlock className="mt-2 h-3 w-16" />
      </View>
    </View>
  );
}

export function ProductGridSkeleton({ count = 4 }: { count?: number }) {
  const rows: number[] = [];
  for (let i = 0; i < count; i += 2) rows.push(i);

  return (
    <View className="mt-3 gap-3 pb-4">
      {rows.map((start) => (
        <View key={start} className="flex-row gap-3">
          <ProductCardSkeleton />
          {start + 1 < count ? <ProductCardSkeleton /> : <View className="flex-1" />}
        </View>
      ))}
    </View>
  );
}
