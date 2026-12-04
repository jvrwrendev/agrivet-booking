import { colors } from "@/theme";
import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useCallback, useEffect, useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  Bell,
  ChevronRight,
  FileText,
  KeyRound,
  LogOut,
  Moon,
  SquarePen,
  User,
  X,
} from "lucide-react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "@/hooks/use-auth";
import { useFavorites } from "@/hooks/use-favorites";
import { listBookingsForAgent } from "@/services/booking.service";
import { listCustomersForAgent } from "@/services/customer.service";
import { listOrdersForBranch } from "@/services/branch-order.service";
import { formatDate, formatDateTime } from "@/lib/utils";
import type { ProfileStackParamList } from "@/app/navigation/types";
import { Text } from "@/components/ui/text";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/error-state";
import { ConfirmationDialog } from "@/components/shared/confirmation-dialog";
import { ModuleHeader } from "@/components/shared/module-header";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";
import { APP_NAME, APP_VERSION, STORAGE_KEYS } from "@/constants";

type ProfileNavigation = NativeStackNavigationProp<ProfileStackParamList>;

interface StatEntry {
  label: string;
  value: number;
}

export function ProfileScreen() {
  const { user, logout } = useAuth();
  const { favoriteIds } = useFavorites();
  const navigation = useNavigation<ProfileNavigation>();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<StatEntry[]>([]);
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [signOutVisible, setSignOutVisible] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [avatarPreviewOpen, setAvatarPreviewOpen] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(
          STORAGE_KEYS.NOTIFICATIONS_ENABLED
        );
        if (stored !== null) setNotificationsEnabled(stored === "true");
      } catch {
        /* keep default */
      }
    })();
  }, []);

  const onToggleNotifications = useCallback((value: boolean) => {
    setNotificationsEnabled(value);
    void AsyncStorage.setItem(
      STORAGE_KEYS.NOTIFICATIONS_ENABLED,
      String(value)
    ).catch(() => {});
  }, []);

  const loadData = useCallback(async () => {
    if (!user) return;
    try {
      if (user.role === "AGENT") {
        const [bookings, customers] = await Promise.all([
          listBookingsForAgent(user.agentId ?? ""),
          listCustomersForAgent(user.agentId ?? ""),
        ]);
        setStats([
          { label: "Bookings", value: bookings.length },
          { label: "Customers", value: customers.length },
        ]);
      } else {
        const orders = await listOrdersForBranch(user.branchId ?? "");
        setStats([
          { label: "Favorites", value: favoriteIds.length },
          { label: "Orders", value: orders.length },
        ]);
      }
      setError(null);
    } catch {
      setError("Failed to load profile details.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [favoriteIds.length, user]);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    void loadData();
  }, [loadData]);

  const onLogout = useCallback(async () => {
    setSignOutVisible(false);
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  }, [logout]);

  if (!user) return null;

  return (
    <SafeAreaView edges={["top", "bottom"]} className="flex-1 bg-background">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 40,
          paddingTop: 12,
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        {/* Top Bar / Header */}
        <ModuleHeader
          eyebrow="Account"
          title="Settings"
          subtitle="Manage your account"
          action={
            <View className="max-w-[160px] rounded-full border border-border bg-card px-3 py-1">
              <Text
                className="text-xs font-medium text-muted-foreground"
                numberOfLines={1}
              >
                {user.fullName || "Agent"}
              </Text>
            </View>
          }
          bleedX={20}
          bleedTop={12}
          className="mb-4"
        />

        {/* Profile Avatar & Info */}
        <View className="items-center my-4">
          <View className="relative">
            <Pressable
              onPress={() => {
                if (user.avatar) setAvatarPreviewOpen(true);
              }}
              accessibilityRole={user.avatar ? "button" : undefined}
              accessibilityLabel={user.avatar ? "Expand profile image" : undefined}
              disabled={!user.avatar}
              className="h-24 w-24 rounded-full border-2 border-primary p-0.5 items-center justify-center bg-card active:opacity-90"
            >
              <Avatar
                name={user.fullName || "User"}
                uri={user.avatar}
                size="xl"
                className="h-full w-full"
              />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate("ProfileEdit")}
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              className="absolute bottom-0 right-0 h-7 w-7 rounded-full bg-primary items-center justify-center active:opacity-80"
            >
              <SquarePen size={13} color={colors.white} />
            </Pressable>
          </View>

          <Text className="mt-3 text-base font-semibold text-foreground text-center">
            {user.fullName || "User"}
          </Text>
          {user.email ? (
            <Text className="text-xs text-muted-foreground mt-0.5 text-center">
              {user.email}
            </Text>
          ) : null}
        </View>

        {/* Stats Card */}
        {loading ? (
          <View className="py-4">
            <LoadingState label="Loading stats..." />
          </View>
        ) : error ? (
          <View className="py-2">
            <ErrorState description={error} onRetry={() => void loadData()} />
          </View>
        ) : (
          <View className="my-3 flex-row items-center rounded-2xl bg-card py-3.5 border border-border">
            {stats.map((stat, index) => (
              <React.Fragment key={stat.label}>
                {index > 0 ? <View className="h-8 w-px bg-border" /> : null}
                <View className="flex-1 items-center">
                  <Text className="text-lg font-bold text-foreground">
                    {stat.value}
                  </Text>
                  <Text className="mt-0.5 text-xs text-muted-foreground">
                    {stat.label}
                  </Text>
                </View>
              </React.Fragment>
            ))}
          </View>
        )}

        {/* Account Section */}
        <View className="mt-4">
          <Text variant="title" weight="semibold" className="mb-2 px-1">
            Account
          </Text>
          <View className="rounded-2xl bg-card border border-border overflow-hidden">
            <Pressable
              onPress={() => navigation.navigate("ProfileEdit")}
              className="flex-row items-center gap-3 p-4 active:bg-background border-b border-border"
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary-light">
                <User size={18} color={colors.primary} />
              </View>
              <Text className="flex-1 text-sm font-medium text-foreground">
                Update Profile
              </Text>
              <ChevronRight size={18} color={colors.textSecondary} />
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate("ProfileChangePassword")}
              className="flex-row items-center gap-3 p-4 active:bg-background"
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary-light">
                <KeyRound size={18} color={colors.primary} />
              </View>
              <Text className="flex-1 text-sm font-medium text-foreground">
                Security and Password
              </Text>
              <ChevronRight size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* Others Section */}
        <View className="mt-5">
          <Text variant="title" weight="semibold" className="mb-2 px-1">
            Others
          </Text>
          <View className="rounded-2xl bg-card border border-border overflow-hidden">
            <View className="flex-row items-center gap-3 p-4 border-b border-border">
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary-light">
                <Bell size={18} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-medium text-foreground">
                  Notifications
                </Text>
                <Text className="mt-0.5 text-xs text-muted-foreground">
                  {notificationsEnabled ? "On" : "Off"}
                </Text>
              </View>
              <Switch
                value={notificationsEnabled}
                onValueChange={onToggleNotifications}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.white}
              />
            </View>

            <View className="flex-row items-center gap-3 p-4">
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary-light">
                <Moon size={18} color={colors.primary} />
              </View>
              <Text className="flex-1 text-sm font-medium text-foreground">
                Dark Mode
              </Text>
              <Switch
                value={isDarkMode}
                onValueChange={setIsDarkMode}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.white}
              />
            </View>
          </View>
        </View>

        {/* Legal Section */}
        <View className="mt-5">
          <Text variant="title" weight="semibold" className="mb-2 px-1">
            Legal
          </Text>
          <View className="rounded-2xl bg-card border border-border overflow-hidden">
            <Pressable
              onPress={() => navigation.navigate("ProfileTerms")}
              className="flex-row items-center gap-3 p-4 active:bg-background"
            >
              <View className="h-9 w-9 items-center justify-center rounded-lg bg-primary-light">
                <FileText size={18} color={colors.primary} />
              </View>
              <Text className="flex-1 text-sm font-medium text-foreground">
                Terms & Policy
              </Text>
              <ChevronRight size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {/* Sign Out */}
        <View className="mt-6">
          <Button
            label="Sign out"
            variant="destructive"
            size="control"
            fullWidth
            leftIcon={<LogOut size={18} color={colors.white} />}
            onPress={() => setSignOutVisible(true)}
            accessibilityLabel="Sign out"
          />
        </View>

        <View className="mt-8 items-center gap-1">
          {user.createdAt ? (
            <Text className="text-xs text-muted-foreground text-center">
              Member since {formatDate(user.createdAt)}
            </Text>
          ) : null}
          {user.lastLogin ? (
            <Text className="text-xs text-muted-foreground text-center">
              Last active {formatDateTime(user.lastLogin)}
            </Text>
          ) : null}
          <Text className="text-sm font-medium text-muted-foreground text-center mt-4">
            {APP_NAME || "Agrivet Supply"} V.{APP_VERSION || "2.0"}
          </Text>
        </View>
      </ScrollView>

      <Modal
        visible={avatarPreviewOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAvatarPreviewOpen(false)}
      >
        <Pressable
          className="flex-1 items-center justify-center bg-black/85 px-6"
          onPress={() => setAvatarPreviewOpen(false)}
          accessibilityRole="button"
          accessibilityLabel="Close image preview"
        >
          <Pressable
            onPress={() => {}}
            className="w-full max-w-md items-center"
          >
            <View className="mb-4 w-full flex-row justify-end">
              <Pressable
                onPress={() => setAvatarPreviewOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                className="h-10 w-10 items-center justify-center rounded-full bg-white/15 active:bg-white/25"
              >
                <X size={20} color="#FFFFFF" />
              </Pressable>
            </View>
            {user.avatar ? (
              <Image
                source={{ uri: user.avatar }}
                resizeMode="contain"
                accessibilityLabel="Expanded profile image"
                className="h-[70vh] w-full rounded-2xl"
              />
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmationDialog
        visible={signOutVisible}
        title="Sign out of your account?"
        description="You will need to re-enter your credentials to access your dashboard."
        confirmLabel="Sign out"
        cancelLabel="Cancel"
        destructive
        presentation="drawer"
        actionsLayout="vertical"
        onConfirm={() => {
          void onLogout();
        }}
        onCancel={() => setSignOutVisible(false)}
      />
      <LoadingOverlay visible={signingOut} message="Signing out..." />
    </SafeAreaView>
  );
}
