import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle } from "react-native-svg";
import { BrandLogo } from "@/components/shared/brand-logo";
import { colors } from "@/theme";
import { Text } from "./text";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface AnimatedLoaderProps {
  message?: string;
  size?: number;
  logoSize?: number;
}

export function AnimatedLoader({
  message,
  size = 72,
  logoSize = 34,
}: AnimatedLoaderProps) {
  const reduceMotion = useReducedMotion();
  const pulse = useSharedValue(1);
  const rotation = useSharedValue(0);
  const progress = useSharedValue(0.25);

  const strokeWidth = 3;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    if (reduceMotion) {
      pulse.value = 1;
      rotation.value = 0;
      progress.value = 0.25;
      return;
    }

    pulse.value = withRepeat(
      withSequence(
        withTiming(1.06, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    rotation.value = withRepeat(
      withTiming(360, { duration: 1400, easing: Easing.linear }),
      -1,
      false
    );

    progress.value = withRepeat(
      withSequence(
        withTiming(0.72, { duration: 900, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration: 900, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      false
    );

    return () => {
      cancelAnimation(pulse);
      cancelAnimation(rotation);
      cancelAnimation(progress);
    };
  }, [progress, pulse, reduceMotion, rotation]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulse.value }],
  }));

  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  const animatedCircleProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View className="items-center justify-center">
      <View className="items-center justify-center" style={{ width: size, height: size }}>
        <Animated.View
          style={[{ position: "absolute", width: size, height: size }, ringStyle]}
        >
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.primaryLight}
              strokeWidth={strokeWidth}
              fill="none"
            />
            <AnimatedCircle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={colors.primary}
              strokeWidth={strokeWidth}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circumference} ${circumference}`}
              animatedProps={animatedCircleProps}
            />
          </Svg>
        </Animated.View>

        <Animated.View style={pulseStyle}>
          <BrandLogo size={logoSize} />
        </Animated.View>
      </View>

      {message ? (
        <Text className="mt-4 text-center text-[14px] font-medium text-muted-foreground">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
