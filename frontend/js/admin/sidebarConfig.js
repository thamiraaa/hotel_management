import {
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Clipboard,
  FileText,
  Home,
  MessageSquare,
  Settings,
  Shield,
  Sparkles,
  Users,
  Wrench,
  Hotel,
  TrendingUp,
  Bell,
  CreditCard,
} from "lucide-react";

/**
 * Admin Dashboard Sidebar Configuration
 * Groups: MAIN, BOOKINGS, ROOMS, GUESTS & TEAM, GROWTH, SETTINGS
 * Each item has: label, icon, path, roles, badge (optional)
 */

export const sidebarConfig = [
  {
    group: "MY STAYS",
    items: [
      {
        label: "My stays",
        icon: Home,
        path: "/customer-dashboard",
        roles: ["Customer"],
      },
      {
        label: "Concierge",
        icon: Sparkles,
        path: "/concierge",
        roles: ["Customer"],
      },
    ],
  },
  {
    group: "MAIN",
    items: [
      {
        label: "Overview",
        icon: Home,
        path: "/admin-dashboard",
        roles: ["Admin", "Staff"],
      },
      {
        label: "AI Assistant",
        icon: Sparkles,
        path: "/admin-dashboard/ai-assistant",
        roles: ["Admin"],
      },
    ],
  },
  {
    group: "BOOKINGS",
    items: [
      {
        label: "All Bookings",
        icon: Clipboard,
        path: "/admin-dashboard/bookings",
        roles: ["Admin", "Staff", "Receptionist"],
      },
      {
        label: "Calendar",
        icon: Calendar,
        path: "/admin-dashboard/calendar",
        roles: ["Admin", "Staff"],
      },
      {
        label: "Check-in / Check-out",
        icon: Clock,
        path: "/admin-dashboard/check-in-out",
        roles: ["Admin", "Staff"],
      },
      {
        label: "Invoices",
        icon: FileText,
        path: "/admin-dashboard/invoices",
        roles: ["Admin", "Staff", "Receptionist"],
      },
      {
        label: "Payments",
        icon: CreditCard,
        path: "/admin-dashboard/payments",
        roles: ["Admin", "Staff", "Receptionist"],
      },
    ],
  },
  {
    group: "ROOMS",
    items: [
      {
        label: "Rooms",
        icon: Hotel,
        path: "/admin-dashboard/rooms",
        roles: ["Admin", "Staff"],
      },
      {
        label: "Room Status Board",
        icon: BarChart3,
        path: "/admin-dashboard/room-status",
        roles: ["Admin", "Staff", "Receptionist"],
      },
      {
        label: "Room Types",
        icon: Clipboard,
        path: "/admin-dashboard/room-types",
        roles: ["Admin"],
      },
      {
        label: "Housekeeping",
        icon: CheckCircle2,
        path: "/admin-dashboard/housekeeping",
        roles: ["Admin", "Housekeeping"],
      },
      {
        label: "Maintenance",
        icon: Wrench,
        path: "/admin-dashboard/maintenance",
        roles: ["Admin", "Housekeeping"],
      },
    ],
  },
  {
    group: "GUESTS & TEAM",
    items: [
      {
        label: "Guests",
        icon: Users,
        path: "/admin-dashboard/guests",
        roles: ["Admin", "Staff", "Receptionist"],
      },
      {
        label: "Staff & Shifts",
        icon: Clock,
        path: "/admin-dashboard/staff",
        roles: ["Admin"],
      },
      {
        label: "Reviews",
        icon: MessageSquare,
        path: "/admin-dashboard/reviews",
        roles: ["Admin", "Staff"],
      },
    ],
  },
  {
    group: "GROWTH",
    items: [
      {
        label: "Offers & Coupons",
        icon: TrendingUp,
        path: "/admin-dashboard/offers",
        roles: ["Admin"],
      },
      {
        label: "Reports",
        icon: BarChart3,
        path: "/admin-dashboard/reports",
        roles: ["Admin"],
      },
      {
        label: "Notifications",
        icon: Bell,
        path: "/admin-dashboard/notifications",
        roles: ["Admin", "Staff"],
      },
    ],
  },
  {
    group: "SETTINGS",
    items: [
      {
        label: "Hotel Settings",
        icon: Settings,
        path: "/admin-dashboard/hotel-settings",
        roles: ["Admin"],
      },
      {
        label: "Audit Logs",
        icon: BookOpen,
        path: "/admin-dashboard/audit",
        roles: ["Admin"],
      },
      {
        label: "Profile",
        icon: Shield,
        path: "/admin-dashboard/profile",
        roles: ["Admin", "Staff"],
      },
    ],
  },
];

/**
 * Get menu items filtered by user role
 */
export function getMenuForRole(userRole) {
  return sidebarConfig.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(userRole)),
  })).filter((group) => group.items.length > 0);
}

/**
 * Find menu item by path
 */
export function findMenuItemByPath(pathname) {
  for (const group of sidebarConfig) {
    const item = group.items.find((item) => item.path === pathname || pathname.includes(item.path));
    if (item) return item;
  }
  return null;
}

/**
 * Get parent group for a menu item path
 */
export function getGroupForPath(pathname, search = "") {
  const tab = new URLSearchParams(search).get("tab");
  for (const group of sidebarConfig) {
    if (group.items.some((item) => {
      const itemUrl = new URL(item.path, "http://localhost");
      if (itemUrl.pathname !== pathname) return false;
      const itemTab = itemUrl.searchParams.get("tab");
      return itemTab ? itemTab === tab : !tab;
    })) {
      return group.group;
    }
  }
  return null;
}
