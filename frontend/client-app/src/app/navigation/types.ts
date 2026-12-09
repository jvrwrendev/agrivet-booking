import type { NavigatorScreenParams } from "@react-navigation/native";
import type { Booking } from "@/types/booking";
import type { BranchOrder } from "@/types/branch-order";

export type OrderSuccessParams =
  | { kind: "agent"; order: Booking }
  | { kind: "branch"; order: BranchOrder };

export type AgentStackParamList = {
  AgentTabs: undefined;
  CustomerAdd: undefined;
  CustomerDetail: { customerId: string };
  BookingCreate:
    | {
        customerId?: string;
        initialStep?: "customer" | "products" | "cart" | "review";
      }
    | undefined;
  BookingDetail: { bookingId: string };
  OrderSuccess: OrderSuccessParams;
  CatalogProductDetail: { productId: string };
  Notifications: { role: "agent" | "branch" };
  ProfileEdit: undefined;
  ProfileChangePassword: undefined;
  ProfileTerms: undefined;
};

export type AgentTabParamList = {
  Dashboard: undefined;
  Customers: undefined;
  Bookings:
    | {
        filter?: "today" | "pending" | "all";
      }
    | undefined;
  Catalog: undefined;
  Profile: undefined;
};

export type BranchStackParamList = {
  BranchTabs: NavigatorScreenParams<BranchTabParamList> | undefined;
  ProductDetail: { productId: string };
  CatalogProductDetail: { productId: string };
  OrderCreate:
    | { initialStep?: "products" | "quantity" | "review" | "submit" }
    | undefined;
  OrderDetail: { orderId: string };
  OrderSuccess: OrderSuccessParams;
  FavoriteProducts: undefined;
  Notifications: { role: "agent" | "branch" };
  ProfileEdit: undefined;
  ProfileChangePassword: undefined;
  ProfileTerms: undefined;
};

export type ProfileStackParamList = {
  ProfileEdit: undefined;
  ProfileChangePassword: undefined;
  ProfileTerms: undefined;
};

export type BranchTabParamList = {
  Dashboard: undefined;
  Catalog:
    | {
        categoryId?: string;
        requestId?: number;
      }
    | undefined;
  Favorites: undefined;
  Orders:
    | {
        filter?: "all" | "pending" | "completed";
      }
    | undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  Register: undefined;
  Terms: undefined;
  VerifyEmail: { email: string };
  VerificationSuccess: undefined;
  VerificationFailure: { email?: string; message?: string };
  Agent: NavigatorScreenParams<AgentStackParamList>;
  Branch: NavigatorScreenParams<BranchStackParamList>;
};
