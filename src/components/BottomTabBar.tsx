import { NavLink, useLocation } from "react-router-dom";
import { Home, PlusCircle, LayoutDashboard, UserCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useIsMobile } from "@/hooks/use-mobile";

const TABS = [
  { to: "/listings", label: "Browse", icon: Home },
  { to: "/create-listing", label: "Create", icon: PlusCircle },
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/profile", label: "Profile", icon: UserCircle },
] as const;

/**
 * Mobile-only bottom tab bar. Hidden on desktop, hidden when not signed in,
 * hidden on the intro/auth/landing routes where it would feel out of place.
 */
export function BottomTabBar() {
  const { user } = useAuth();
  const isMobile = useIsMobile();
  const location = useLocation();

  if (!isMobile || !user) return null;

  const hiddenOn = ["/", "/auth", "/intro"];
  if (hiddenOn.includes(location.pathname)) return null;

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85 safe-bottom"
      aria-label="Primary"
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-around px-2 pt-2">
        {TABS.map(({ to, label, icon: Icon }) => (
          <li key={to} className="flex-1">
            <NavLink
              to={to}
              end={to === "/listings"}
              className={({ isActive }) =>
                cn(
                  "flex flex-col items-center justify-center gap-1 rounded-lg py-2 text-[11px] font-medium transition-colors active:scale-[0.96]",
                  isActive
                    ? "text-primary"
                    : "text-muted-foreground hover:text-primary",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <span
                    className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                      isActive && "bg-secondary/40",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
