import tokens from "./tokens.json";

export const colors = tokens.colors;
export const radius = tokens.radius;
export const control = tokens.control;
export const typography = tokens.typography;

export const fontFamily = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
} as const;
