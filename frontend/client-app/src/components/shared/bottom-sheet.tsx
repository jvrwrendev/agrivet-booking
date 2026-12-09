import { colors } from "@/theme";
import React, { useEffect } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
  type ViewStyle,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Check, X } from "lucide-react-native";
import { Text } from "@/components/ui/text";

interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title?: string;
  description?: string;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Fraction of window height. Defaults to 0.5 (50%). */
  heightRatio?: number;
  /** Use "auto" for content-sized sheets capped at heightRatio. */
  heightMode?: "fixed" | "auto";
  showCloseButton?: boolean;
  scrollable?: boolean;
  contentContainerStyle?: ViewStyle;
  /** Allow dragging the handle/header up to expand to near full-screen. */
  expandable?: boolean;
  /** Cover the whole screen (used by long option lists such as regions). */
  fullScreen?: boolean;
}

export function BottomSheet({
  visible,
  onClose,
  title,
  description,
  children,
  footer,
  heightRatio = 0.5,
  heightMode = "fixed",
  showCloseButton = true,
  scrollable = true,
  contentContainerStyle,
  expandable = false,
  fullScreen = false,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();

  const minHeight = Math.round(windowHeight * (fullScreen ? 1 : heightRatio));
  const expandedHeight = Math.round(windowHeight - Math.max(insets.top, 12) - 8);
  const maxAllowedHeight =
    expandable && heightMode === "fixed" ? expandedHeight : minHeight;

  const animatedHeight = useSharedValue(minHeight);
  const startHeight = useSharedValue(minHeight);

  useEffect(() => {
    if (visible) {
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value is intentionally mutable.
      animatedHeight.value = withTiming(minHeight, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- animatedHeight is a stable shared value.
  }, [minHeight, visible]);

  const panGesture = Gesture.Pan()
    .enabled(expandable && heightMode === "fixed" && !fullScreen)
    .onBegin(() => {
      startHeight.value = animatedHeight.value;
    })
    .onUpdate((event) => {
      const next = startHeight.value - event.translationY;
      const clamped = Math.max(minHeight, Math.min(maxAllowedHeight, next));
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value is intentionally mutable.
      animatedHeight.value = clamped;
    })
    .onEnd((event) => {
      const shouldExpand =
        event.velocityY < -450 ||
        (Math.abs(event.velocityY) < 450 &&
          animatedHeight.value > (minHeight + maxAllowedHeight) / 2);
      const target = shouldExpand ? maxAllowedHeight : minHeight;
      // eslint-disable-next-line react-hooks/immutability -- Reanimated shared value is intentionally mutable.
      animatedHeight.value = withTiming(target, {
        duration: 220,
        easing: Easing.out(Easing.cubic),
      });
    });

  const animatedSheetStyle = useAnimatedStyle(() => ({
    height:
      expandable && heightMode === "fixed" && !fullScreen
        ? animatedHeight.value
        : undefined,
  }));

  const sheetHeightStyle = fullScreen
    ? { flex: 1 }
    : heightMode === "fixed"
      ? expandable
        ? { minHeight, maxHeight: maxAllowedHeight }
        : { height: minHeight }
      : { maxHeight: minHeight };

  const headerContent = (
    <GestureDetector gesture={panGesture}>
      <View>
        <View className="items-center pb-2 pt-3">
          <View
            style={{
              width: 44,
              height: 5,
              borderRadius: 999,
              backgroundColor: "#D1D5DB",
            }}
          />
        </View>

        {(title || description || showCloseButton) && (
          <View className="flex-row items-start justify-between gap-4 px-5 pb-4 pt-1">
            <View className="flex-1 pr-2">
              {title ? (
                <Text
                  weight="semibold"
                  className="text-[20px] leading-7 text-foreground"
                >
                  {title}
                </Text>
              ) : null}
              {description ? (
                <Text className="mt-1 text-[14px] leading-5 text-muted-foreground">
                  {description}
                </Text>
              ) : null}
              {expandable && !fullScreen ? (
                <Text className="mt-2 text-[12px] text-muted-foreground">
                  Drag up for full screen
                </Text>
              ) : null}
            </View>
            {showCloseButton ? (
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Close"
                className="h-9 w-9 items-center justify-center rounded-full border border-border bg-white active:bg-secondary"
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            ) : null}
          </View>
        )}
      </View>
    </GestureDetector>
  );

  const bodyContent = scrollable ? (
    <ScrollView
      style={{ flex: 1 }}
      bounces={false}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[
        { paddingHorizontal: 20, paddingBottom: 16, flexGrow: 1 },
        contentContainerStyle,
      ]}
    >
      {children}
    </ScrollView>
  ) : (
    <View
      style={[
        { paddingHorizontal: 20, paddingBottom: 16, flex: 1 },
        contentContainerStyle,
      ]}
    >
      {children}
    </View>
  );

  const footerContent = footer ? (
    <View className="border-t border-border px-5 pt-4">{footer}</View>
  ) : null;

  if (fullScreen) {
    // Dedicated full-screen presentation. Using a plain flex container avoids
    // Android edge-to-edge / translucent-status-bar layouts where a measured
    // pixel height can leave the sheet looking half-height.
    return (
      <Modal
        transparent
        visible={visible}
        animationType="slide"
        onRequestClose={onClose}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "#FFFFFF",
            paddingTop: Math.max(insets.top, 12),
            paddingBottom: Math.max(insets.bottom, 12) + 12,
          }}
        >
          {headerContent}
          {bodyContent}
          {footerContent}
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            backgroundColor: "rgba(17, 24, 39, 0.45)",
          }}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close drawer"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ justifyContent: "flex-end" }}
          pointerEvents="box-none"
        >
          <Animated.View
            className="w-full overflow-hidden border-t border-border bg-white"
            style={[
              {
                borderTopLeftRadius: 24,
                borderTopRightRadius: 24,
                paddingBottom: Math.max(insets.bottom, 12) + 12,
              },
              sheetHeightStyle,
              animatedSheetStyle,
            ]}
          >
            {headerContent}
            {bodyContent}
            {footerContent}
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

interface BottomSheetOptionProps {
  label: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  disabled?: boolean;
}

export function BottomSheetOption({
  label,
  description,
  selected = false,
  onPress,
  disabled = false,
}: BottomSheetOptionProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      className="mb-2 flex-row items-center rounded-2xl border px-4 py-3.5 active:opacity-90"
      style={{
        minHeight: 56,
        borderColor: selected ? colors.primary : "#E5E7EB",
        backgroundColor: selected ? colors.primaryLight : "#FFFFFF",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <View className="mr-3 h-5 w-5 items-center justify-center rounded-full border"
        style={{
          borderColor: selected ? colors.primary : "#9CA3AF",
          backgroundColor: selected ? colors.primary : "#FFFFFF",
        }}
      >
        {selected ? <Check size={12} color={colors.white} strokeWidth={3} /> : null}
      </View>

      <View className="flex-1">
        <Text
          weight={selected ? "semibold" : "medium"}
          className="text-[16px] leading-6"
          style={{ color: selected ? colors.primaryDark : colors.text }}
        >
          {label}
        </Text>
        {description ? (
          <Text className="mt-0.5 text-[14px] leading-5 text-muted-foreground">
            {description}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}
