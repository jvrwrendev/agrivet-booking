import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Check } from "lucide-react-native";
import { colors } from "@/theme";
import { Text } from "./text";

interface SuccessAnimationProps {
  message?: string;
  size?: number;
  onComplete?: () => void;
  duration?: number;
}

export function SuccessAnimation({
  message,
  size = 56,
  onComplete,
  duration = 700,
}: SuccessAnimationProps) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(reduceMotion ? 1 : 0.85);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      scale.value = 1;
      opacity.value = 1;
      const t = setTimeout(() => onComplete?.(), duration);
      return () => clearTimeout(t);
    }

    opacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.ease) });
    scale.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.back(1.2)) });

    const t = setTimeout(() => onComplete?.(), duration);
    return () => clearTimeout(t);
  }, [duration, onComplete, opacity, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <View className="items-center justify-center">
      <Animated.View
        style={[
          animatedStyle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.primaryLight,
            alignItems: "center",
            justifyContent: "center",
          },
        ]}
      >
        <View
          style={{
            width: size - 14,
            height: size - 14,
            borderRadius: (size - 14) / 2,
            backgroundColor: colors.primary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={Math.round(size * 0.4)} color={colors.white} strokeWidth={2.8} />
        </View>
      </Animated.View>
      {message ? (
        <Text className="mt-4 text-center text-[14px] font-medium text-muted-foreground">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
