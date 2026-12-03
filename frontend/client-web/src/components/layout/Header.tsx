import { useMemo, useState } from "react";
import {
  Bell,
  ChevronDown,
  KeyRound,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingCart,
  User,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/useAuth";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { useProductsStore } from "@/features/products/hooks/useProductsStore";
import { useCustomersStore } from "@/features/customers/hooks/useCustomersStore";
import { useBookingsStore } from "@/features/bookings/hooks/useBookingsStore";
import { ROLE_LABELS } from "@/lib/permissions";
import { cn, initials, relativeTime } from "@/lib/utils";

interface HeaderProps {
  onMenuClick?: () => void;
}

interface SearchResult {
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: typeof Package;
}

const MAX_PER_GROUP = 4;

export function Header({ onMenuClick }: HeaderProps) {
  const { user, logout } = useAuth();
  const { notifications, unreadCount, markRead, markAllRead } =
    useNotifications();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");

  const { products } = useProductsStore();
  const { customers } = useCustomersStore();
  const { bookings } = useBookingsStore();

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];

    const productHits: SearchResult[] = products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q)
      )
      .slice(0, MAX_PER_GROUP)
      .map((p) => ({
        id: p.id,
        title: p.name,
        subtitle: p.sku,
        href: `/products/${p.id}`,
        icon: Package,
      }));

    const customerHits: SearchResult[] = customers
      .filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.contactNumber.toLowerCase().includes(q),
      )
      .slice(0, MAX_PER_GROUP)
      .map((c) => ({
        id: c.id,
        title: c.fullName,
        subtitle: c.contactNumber,
        href: `/customers/${c.id}`,
        icon: Users,
      }));

    const bookingHits: SearchResult[] = bookings
      .filter(
        (b) =>
          b.reference.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q)
      )
      .slice(0, MAX_PER_GROUP)
      .map((b) => ({
        id: b.id,
        title: b.reference,
        subtitle: b.customerName,
        href: `/bookings/${b.id}`,
        icon: ShoppingCart,
      }));

    return [
      { label: "Products", results: productHits },
      { label: "Customers", results: customerHits },
      { label: "Bookings", results: bookingHits },
    ].filter((g) => g.results.length > 0);
  }, [query, products, customers, bookings]);

  const total = groups.reduce((sum, g) => sum + g.results.length, 0);

  if (!user) return null;

  const handleLogout = () => {
    navigate("/login", { replace: true });
    void logout();
  };

  const handleSearchSelect = (href: string) => {
    setSearchOpen(false);
    setQuery("");
    navigate(href);
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b bg-card px-4 lg:px-6">
      <Button
        variant="ghost"
        size="icon"
        className="shrink-0 text-muted-foreground hover:text-foreground lg:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </Button>

      <div className="hidden min-w-0 flex-1 md:flex md:max-w-md lg:max-w-lg">
        <Popover open={searchOpen} onOpenChange={setSearchOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex h-10 w-full items-center gap-2 rounded-lg border bg-card px-3 text-sm text-muted-foreground",
                "transition-colors hover:bg-primary-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              )}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">
                Search products, bookings, customers, or orders...
              </span>
            </button>
          </PopoverTrigger>
          <PopoverContent
            align="start"
            className="w-[420px] max-w-[calc(100vw-2rem)] p-0"
          >
            <div className="relative border-b">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, bookings, customers, or orders..."
                aria-label="Search products, bookings, customers, or orders"
                className="h-10 border-0 pl-9 focus-visible:ring-0 focus-visible:ring-offset-0"
              />
            </div>

            {query.trim().length < 2 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                Type at least two characters to search.
              </p>
            ) : total === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted-foreground">
                No results for “{query.trim()}”.
              </p>
            ) : (
              <ScrollArea className="max-h-80">
                <div className="p-2">
                  {groups.map((group) => (
                    <div key={group.label} className="mb-2 last:mb-0">
                      <div className="px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {group.label}
                      </div>
                      {group.results.map((result) => {
                        const Icon = result.icon;
                        return (
                          <button
                            key={`${group.label}-${result.id}`}
                            type="button"
                            onClick={() => handleSearchSelect(result.href)}
                            className={cn(
                              "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors",
                              "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                            )}
                          >
                            <Icon
                              className="h-4 w-4 shrink-0 text-muted-foreground"
                              aria-hidden
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-medium text-foreground">
                                {result.title}
                              </span>
                              {result.subtitle && (
                                <span className="block truncate text-xs text-muted-foreground">
                                  {result.subtitle}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-10 w-10 rounded-lg text-muted-foreground hover:bg-primary-light hover:text-primary-dark"
              aria-label={
                unreadCount > 0
                  ? `Notifications, ${unreadCount} unread`
                  : "Notifications"
              }
            >
              <Bell className="h-5 w-5" aria-hidden />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold tabular-nums text-primary-foreground">
                  {unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80 p-0">
            <div className="flex items-center justify-between gap-3 px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-foreground">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-light px-1.5 text-[11px] font-medium tabular-nums text-primary-dark">
                    {unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="rounded-sm text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  Mark all read
                </button>
              )}
            </div>
            <DropdownMenuSeparator className="my-0" />
            {notifications.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-muted">
                  <Bell className="h-4 w-4 text-muted-foreground" aria-hidden />
                </div>
                <p className="text-sm font-medium text-foreground">
                  All caught up
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  New notifications will appear here.
                </p>
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto scrollbar-thin">
                {notifications.map((n) => (
                  <DropdownMenuItem
                    key={n.id}
                    onSelect={() => {
                      markRead(n.id);
                      navigate(n.href);
                    }}
                    className="cursor-pointer items-start gap-3 rounded-none px-4 py-3 focus:bg-accent"
                  >
                    <span
                      className={cn(
                        "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                        n.read ? "bg-transparent" : "bg-primary"
                      )}
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block truncate text-sm leading-5",
                          n.read
                            ? "text-muted-foreground"
                            : "font-medium text-foreground"
                        )}
                      >
                        {n.title}
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">
                        {relativeTime(n.timestamp)}
                      </span>
                    </span>
                  </DropdownMenuItem>
                ))}
              </div>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                "flex items-center gap-2 rounded-lg px-1.5 py-1 text-left sm:gap-2.5 sm:px-2",
                "transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                "data-[state=open]:bg-accent"
              )}
              aria-label="Account menu"
            >
              <Avatar className="h-10 w-10 shrink-0 rounded-full">
                <AvatarImage src={user.avatar} alt={user.fullName} />
                <AvatarFallback className="rounded-full bg-primary-light text-xs font-semibold text-primary-dark">
                  {initials(user.fullName)}
                </AvatarFallback>
              </Avatar>
              <div className="hidden min-w-0 flex-col items-start leading-none md:flex">
                <span className="max-w-[160px] truncate text-sm font-medium text-foreground">
                  {user.fullName}
                </span>
                <span className="mt-1 max-w-[160px] truncate text-xs leading-none text-muted-foreground">
                  {ROLE_LABELS[user.role] ?? user.role}
                </span>
              </div>
              <ChevronDown
                className="hidden h-4 w-4 shrink-0 text-muted-foreground md:block"
                aria-hidden
              />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="font-normal">
              <div className="flex flex-col gap-1">
                <p className="truncate text-sm font-medium leading-none text-foreground">
                  {user.fullName}
                </p>
                <p className="truncate text-xs leading-none text-muted-foreground">
                  {user.email}
                </p>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => navigate("/settings?tab=profile")}
              className="cursor-pointer"
            >
              <User className="h-4 w-4" aria-hidden />
              My Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => navigate("/settings?tab=general")}
              className="cursor-pointer"
            >
              <Settings className="h-4 w-4" aria-hidden />
              Account Settings
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => navigate("/settings?tab=security")}
              className="cursor-pointer"
            >
              <KeyRound className="h-4 w-4" aria-hidden />
              Change Password
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={handleLogout}
              className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
