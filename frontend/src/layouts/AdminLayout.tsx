import { useCallback, useState } from "react";
import { Outlet } from "react-router-dom";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  MenuTwoLineIcon,
  Cancel01Icon,
} from "@hugeicons/core-free-icons";

import AdminSidebar from "../components/admin/AdminSidebar";
import Footer from "../components/Footer";

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const closeSidebar = useCallback(() => {
    setSidebarOpen(false);
  }, []);

  return (
    <div className="flex min-h-screen bg-(--color-background)">
      <AdminSidebar
        open={sidebarOpen}
        onClose={closeSidebar}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:ml-64">
        {/* Mobile navigation bar */}
        <header className="sticky top-0 z-30 flex min-h-16 items-center border-b border-(--color-border) bg-(--color-background)/70 px-4 backdrop-blur-xl lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen((current) => !current)}
            aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
            className="rounded-(--radius-sm) p-2 text-(--color-text) transition-colors hover:bg-(--color-surface-muted) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--color-accent)"
          >
            <HugeiconsIcon
              icon={sidebarOpen ? Cancel01Icon : MenuTwoLineIcon}
              size={24}
              strokeWidth={1.8}
              aria-hidden="true"
            />
          </button>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>

        <Footer />
      </div>
    </div>
  );
}