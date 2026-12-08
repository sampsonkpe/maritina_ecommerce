import { useEffect } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  DashboardSquare03Icon,
  PackageIcon,
  ShoppingBasket01Icon,
  UserIcon,
  Setting07Icon,
  Cancel01Icon,
  Store01Icon,
  BoxesIcon,
  CreditCardIcon,
  StarIcon,
  ChartLineData02Icon,
} from "@hugeicons/core-free-icons";

import { useAuth } from "../../context/AuthContext";
import LogoutButton from "../auth/LogoutButton";

interface AdminSidebarProps {
  open: boolean;
  onClose: () => void;
}

const navigation = [
  {
    label: "Dashboard",
    path: "/admin",
    icon: DashboardSquare03Icon,
    end: true,
  },
  {
    label: "Products",
    path: "/admin/products",
    icon: ShoppingBasket01Icon,
  },
  {
    label: "Inventory",
    path: "/admin/inventory",
    icon: BoxesIcon,
  },
  {
    label: "Orders",
    path: "/admin/orders",
    icon: PackageIcon,
  },
  {
    label: "Customers",
    path: "/admin/customers",
    icon: UserIcon,
  },
  {
    label: "Payments",
    path: "/admin/payments",
    icon: CreditCardIcon,
  },
  {
    label: "Reviews",
    path: "/admin/reviews",
    icon: StarIcon,
  },
  {
    label: "Analytics & Reports",
    path: "/admin/analytics",
    icon: ChartLineData02Icon,
  },
  {
    label: "Settings",
    path: "/admin/settings",
    icon: Setting07Icon,
  },
  {
    label: "Admin Accounts",
    path: "/admin/admins",
    icon: UserIcon,
    superAdminOnly: true,
  },
  {
    label: "Activity Logs",
    path: "/admin/activity-logs",
    icon: ChartLineData02Icon,
    superAdminOnly: true,
  },
];

export default function AdminSidebar({
  open,
  onClose,
}: AdminSidebarProps) {
  const location = useLocation();
  const { user } = useAuth();

  const visibleNavigation = navigation.filter(
    (item) => !item.superAdminOnly || user?.is_superuser
  );

  useEffect(() => {
    onClose();
  }, [location.pathname, onClose]);

  useEffect(() => {
    if (!open) return;

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-(--color-overlay)/40 backdrop-blur-sm lg:hidden"
        />
      )}

      <aside
        id="admin-sidebar"
        className={`
          fixed inset-y-0 left-0 z-50 flex w-64 flex-col
          border-r border-(--color-border)
          bg-(--color-background)/80
          shadow-[0_0_30px_var(--color-shadow)]
          backdrop-blur-xl
          transition-transform duration-300 ease-out
          lg:translate-x-0
          ${open ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        <div className="flex min-h-16 items-center justify-between border-b border-(--color-border) px-6">
          <Link
            to="/admin"
            className="min-w-0 rounded-(--radius-sm) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent)"
          >
            <span className="block text-lg font-bold tracking-tight text-(--color-text)">
              KAHWƐ
            </span>
            <span className="block text-xs text-(--color-text-muted)">
              Administration
            </span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-(--radius-sm) p-2 text-(--color-text) transition-colors hover:bg-(--color-surface-muted) lg:hidden"
          >
            <HugeiconsIcon
              icon={Cancel01Icon}
              size={20}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-4">
          {visibleNavigation.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={"end" in item ? item.end : false}
              className={({ isActive }) =>
                `
                  flex items-center gap-3
                  rounded-(--radius-md)
                  px-3 py-2.5
                  text-sm font-medium
                  transition-all duration-200
                  focus-visible:outline-none
                  focus-visible:ring-2
                  focus-visible:ring-(--color-accent)
                  ${
                    isActive
                      ? "bg-(--color-accent) text-(--color-accent-foreground)"
                      : "text-(--color-text-muted) hover:bg-(--color-surface-muted) hover:text-(--color-text)"
                  }
                `
              }
            >
              <HugeiconsIcon
                icon={item.icon}
                size={20}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="space-y-2 border-t border-(--color-border) p-4">
          <Link
            to="/"
            className="
              flex items-center gap-3
              rounded-(--radius-md)
              border border-(--color-border)
              bg-(--color-surface)/70
              px-3 py-2.5
              text-sm font-medium
              text-(--color-text)
              transition-all duration-200
              hover:bg-(--color-surface-muted)
              hover:border-(--color-text-muted)
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-(--color-accent)
            "
          >
            <HugeiconsIcon
              icon={Store01Icon}
              size={20}
              strokeWidth={1.8}
              aria-hidden="true"
            />
            <span>View storefront</span>
          </Link>

          <LogoutButton />
        </div>
      </aside>
    </>
  );
}