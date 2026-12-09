import React, { useState } from "react";
import { TextInput, View } from "react-native";
import { Search } from "lucide-react-native";
import { cn } from "@/lib/utils";
import { colors, fontFamily, radius } from "@/theme";

interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  className?: string;
}

export function SearchInput({
  value,
  onChangeText,
  placeholder = "Search...",
  className,
}: SearchInputProps) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={{ borderRadius: radius.control }}
      className={cn(
        "h-12 flex-row items-center border bg-card px-3.5",
        focused
          ? "border-field-focus"
          : "border-field hover:border-field-hover",
        className
      )}
    >
      <Search color={colors.textSecondary} size={18} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.primary}
        className="ml-2.5 flex-1 text-sm text-foreground"
        style={{ fontFamily: fontFamily.regular, paddingVertical: 0 }}
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}
