import React, { useEffect } from "react";
import { Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { Divider } from "@/components/ui/divider";

interface ConfirmationDialogProps {
  visible: boolean;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  presentation?: "dialog" | "drawer";
  actionsLayout?: "horizontal" | "vertical";
}

export function ConfirmationDialog({
  visible,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive,
  onConfirm,
  onCancel,
  presentation = "dialog",
  actionsLayout = "horizontal",
}: ConfirmationDialogProps) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const translateY = useSharedValue(24);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (presentation !== "drawer") return;
    if (visible) {
      translateY.value = reduceMotion ? 0 : 24;
      opacity.value = 0;
      opacity.value = withTiming(1, { duration: 180, easing: Easing.out(Easing.ease) });
      translateY.value = withTiming(0, { duration: reduceMotion ? 1 : 220, easing: Easing.out(Easing.cubic) });
    } else {
      opacity.value = 0;
      translateY.value = 24;
    }
  }, [opacity, presentation, reduceMotion, translateY, visible]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (presentation === "drawer") {
    return (
      <Modal
        transparent
        visible={visible}
        animationType="none"
        onRequestClose={onCancel}
        statusBarTranslucent
        navigationBarTranslucent
      >
        <View className="flex-1 justify-end">
          <Animated.View
            style={[
              {
                position: "absolute",
                top: 0,
                right: 0,
                bottom: 0,
                left: 0,
                backgroundColor: "rgba(0,0,0,0.4)",
              },
              backdropStyle,
            ]}
          >
            <Pressable
              style={{ flex: 1 }}
              onPress={onCancel}
              accessibilityRole="button"
              accessibilityLabel="Close dialog"
            />
          </Animated.View>

          <Animated.View style={sheetStyle}>
            <Pressable
              onPress={() => {}}
              className="w-full rounded-t-3xl border-t border-border bg-card px-5 pt-3"
              style={{ paddingBottom: Math.max(insets.bottom, 16) + 12 }}
            >
              <View className="mb-4 items-center">
                <View className="h-1 w-10 rounded-full bg-muted" />
              </View>

              <View className="pb-4">
                <Text variant="h3" weight="semibold" className="text-center">
                  {title}
                </Text>
                {description ? (
                  <Text variant="small" tone="muted" className="mt-2 text-center leading-5">
                    {description}
                  </Text>
                ) : null}
              </View>

              <Divider />

              <View className={actionsLayout === "vertical" ? "gap-3 pt-4" : "flex-row gap-3 pt-4"}>
                <Button
                  label={cancelLabel}
                  variant="outline"
                  onPress={onCancel}
                  fullWidth
                  className={actionsLayout === "vertical" ? undefined : "flex-1"}
                />
                <Button
                  label={confirmLabel}
                  variant={destructive ? "destructive" : "primary"}
                  onPress={onConfirm}
                  fullWidth
                  className={actionsLayout === "vertical" ? undefined : "flex-1"}
                />
              </View>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        onPress={onCancel}
        className="flex-1 bg-black/40 items-center justify-center px-5"
      >
        <Pressable
          onPress={() => {}}
          className="w-full max-w-md rounded-2xl border border-border bg-card"
        >
          <View className="p-5">
            <Text variant="h3" weight="semibold">
              {title}
            </Text>
            {description ? (
              <Text variant="small" tone="muted" className="mt-1.5">
                {description}
              </Text>
            ) : null}
          </View>
          <Divider />
          <View className="flex-row p-3 gap-2">
            <Button
              label={cancelLabel}
              variant="outline"
              onPress={onCancel}
              fullWidth
              className="flex-1"
            />
            <Button
              label={confirmLabel}
              variant={destructive ? "destructive" : "primary"}
              onPress={onConfirm}
              fullWidth
              className="flex-1"
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
