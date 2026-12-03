import React from "react";
import { Modal, View } from "react-native";
import { AnimatedLoader } from "./AnimatedLoader";
import { SuccessAnimation } from "./SuccessAnimation";

interface LoadingOverlayProps {
  visible: boolean;
  message?: string;
  success?: boolean;
  successMessage?: string;
  onSuccessComplete?: () => void;
  blocking?: boolean;
}

export function LoadingOverlay({
  visible,
  message,
  success = false,
  successMessage,
  onSuccessComplete,
  blocking = true,
}: LoadingOverlayProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => {
        if (!blocking) onSuccessComplete?.();
      }}
    >
      <View
        className="flex-1 items-center justify-center bg-black/20 px-8"
        pointerEvents={blocking ? "auto" : "box-none"}
        accessibilityViewIsModal={blocking}
      >
        <View className="min-w-[180px] max-w-[280px] items-center rounded-3xl bg-card/95 px-8 py-8">
          {success ? (
            <SuccessAnimation
              message={successMessage ?? message ?? "Success"}
              onComplete={onSuccessComplete}
            />
          ) : (
            <AnimatedLoader message={message} />
          )}
        </View>
      </View>
    </Modal>
  );
}
