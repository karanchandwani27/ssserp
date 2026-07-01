import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Receipt,
  Users,
  Truck,
  UserCog,
  Warehouse,
  Bell,
  FileBarChart,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const items = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard", testId: "nav-dashboard", end: true },
  { to: "/inventory", icon: Package, label: "Inventory", testId: "nav-inventory" },
  { to: "/purchases", icon: ShoppingCart, label: "Purchases", testId: "nav-purchases" },
  { to: "/sales", icon: Receipt, label: "Sales", testId: "nav-sales" },
  { to: "/customers", icon: Users, label: "Customers", testId: "nav-customers" },
  { to: "/suppliers", icon: Truck, label: "Suppliers", testId: "nav-suppliers" },
  { to: "/employees", icon: UserCog, label: "Employees", testId: "nav-employees" },
  { to: "/godowns", icon: Warehouse, label: "Godowns", testId: "nav-godowns" },
  { to: "/alerts", icon: Bell, label: "Alerts", testId: "nav-alerts" },
  { to: "/reports", icon: FileBarChart, label: "Reports", testId: "nav-reports" },
];

export default function Sidebar({ businessName = "SSS" }) {
  const { logout, user } = useAuth();
  return (
    <aside
      data-testid="sidebar"
      className="hidden md:flex flex-col w-60 h-screen sticky top-0 bg-white border-r border-slate-200"
    >
      <div className="px-6 py-5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-heading font-bold">
            {businessName.slice(0, 1)}
          </div>
          <div>
            <div className="font-heading font-semibold text-slate-900 text-lg leading-none">
              {businessName}
            </div>
            <div className="text-[10px] uppercase tracking-widest text-slate-400 mt-1">
              Trading Suite
            </div>
          </div>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            data-testid={it.testId}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                isActive
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`
            }
          >
            <it.icon className="w-4 h-4" strokeWidth={2} />
            {it.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-3 border-t border-slate-200">
        <div className="px-3 pb-2">
          <div className="text-xs text-slate-500">Signed in as</div>
          <div className="text-sm font-medium text-slate-900 truncate">
            {user?.email || "owner"}
          </div>
        </div>
        <button
          data-testid="btn-logout"
          onClick={logout}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
