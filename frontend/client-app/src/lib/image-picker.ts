import * as ImagePicker from "expo-image-picker";

export interface PickImageResult {
  uri?: string;
  /** Base64 data URL suitable for the API's avatar field. */
  dataUrl?: string;
  error?: string;
}

export async function pickProfileImage(): Promise<PickImageResult> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

  if (!permission.granted) {
    return {
      error: "Photo library access is required to choose a profile image.",
    };
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.7,
    base64: true,
  });

  if (result.canceled) return {};

  const asset = result.assets[0];
  if (!asset) return {};

  const mimeType = asset.mimeType || "image/jpeg";
  const dataUrl = asset.base64 ? `data:${mimeType};base64,${asset.base64}` : undefined;

  return { uri: asset.uri, dataUrl };
}
