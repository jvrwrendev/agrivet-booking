import React from "react";
import { View } from "react-native";
import { Card } from "@/components/ui/card";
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
    <Card padded={false} className="flex-1 overflow-hidden rounded-2xl border border-border bg-card">
      <View className="w-full border-b border-border bg-secondary/50" style={{ aspectRatio: 1 }} />
      <View className="p-3">
        <SkeletonBlock className="h-3 w-16" />
        <SkeletonBlock className="mt-2 h-4 w-full" />
        <SkeletonBlock className="mt-1 h-4 w-3/4" />
        <SkeletonBlock className="mt-2 h-3 w-20" />
        <SkeletonBlock className="mt-3 h-5 w-24" />
        <SkeletonBlock className="mt-3 h-3 w-20" />
      </View>
      <View className="px-3 pb-3">
        <SkeletonBlock className="h-10 w-full rounded-full" />
      </View>
    </Card>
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
