import React from "react";
import { Modal, Pressable, View } from "react-native";
import { Text } from "@/components/ui/text";
import { Button } from "@/components/ui/button";
import { Divider } from "@/components/ui/divider";
import { BottomSheet } from "@/components/shared/bottom-sheet";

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
  if (presentation === "drawer") {
    return (
      <BottomSheet
        visible={visible}
        onClose={onCancel}
        title={title}
        description={description}
        showCloseButton={false}
        footer={
          <View
            className={
              actionsLayout === "vertical"
                ? "gap-3"
                : "flex-row gap-3"
            }
          >
            <Button
              label={cancelLabel}
              variant="outline"
              size="control"
              onPress={onCancel}
              fullWidth
              className={actionsLayout === "vertical" ? undefined : "flex-1"}
            />
            <Button
              label={confirmLabel}
              variant={destructive ? "destructive" : "primary"}
              size="control"
              onPress={onConfirm}
              fullWidth
              className={actionsLayout === "vertical" ? undefined : "flex-1"}
            />
          </View>
        }
      >
        <View className="min-h-[80px]" />
      </BottomSheet>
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
