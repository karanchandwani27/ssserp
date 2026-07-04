import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { LayoutDashboard, Package, ShoppingCart, Receipt, ClipboardList, Users, Truck, UserCog, Warehouse, Bell, FileBarChart, Settings, LogOut } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";

const items = [
  { to: "/", icon: LayoutDashboard, label: "Dashboard", testId: "nav-dashboard", end: true },
  { to: "/inventory", icon: Package, label: "Inventory", testId: "nav-inventory" },
  { to: "/purchases", icon: ShoppingCart, label: "Purchases", testId: "nav-purchases" },
  { to: "/orders", icon: ClipboardList, label: "Orders", testId: "nav-orders" },
  { to: "/sales", icon: Receipt, label: "Sales", testId: "nav-sales" },
  { to: "/customers", icon: Users, label: "Customers", testId: "nav-customers" },
  { to: "/suppliers", icon: Truck, label: "Suppliers", testId: "nav-suppliers" },
  { to: "/employees", icon: UserCog, label: "Employees", testId: "nav-employees" },
  { to: "/godowns", icon: Warehouse, label: "Godowns", testId: "nav-godowns" },
  { to: "/reports", icon: FileBarChart, label: "Reports", testId: "nav-reports" },
  { to: "/settings", icon: Settings, label: "Settings", testId: "nav-settings" },
];

export default function Sidebar({ businessName = "SSS" }) {
  const { logout, user } = useAuth();
  const [alertCount, setAlertCount] = useState(0);

  useEffect(() => {
    const fetchAlerts = () => api.get("/dashboard/stats").then(r => setAlertCount(r.data.alerts_count || 0)).catch((e) => console.error("Alert count fetch failed:", e));
    fetchAlerts();
    const t = setInterval(fetchAlerts, 30000);
    return () => clearInterval(t);
  }, []);

  return (
    <aside data-testid="sidebar" className="hidden md:flex flex-col w-60 h-screen sticky top-0 bg-white border-r border-slate-200">
      <div className="px-6 py-5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center text-white font-heading font-bold">{businessName.slice(0,1)}</div>
          <div><div className="font-heading font-semibold text-slate-900 text-lg leading-none">{businessName}</div><div className="text-[10px] uppercase tracking-widest text-slate-400 mt-1">Trading Suite</div></div>
        </div>
      </div>
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {items.map((it) => (
          <NavLink key={it.to} to={it.to} end={it.end} data-testid={it.testId}
            className={({isActive})=>`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${isActive?"bg-blue-50 text-blue-700":"text-slate-600 hover:bg-slate-50 hover:text-slate-900"}`}>
            <it.icon className="w-4 h-4" strokeWidth={2}/>{it.label}
          </NavLink>
        ))}
        {/* Highlighted Alerts */}
        <NavLink to="/alerts" data-testid="nav-alerts"
          className={({isActive})=>`relative flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-all mt-2 ${isActive?"bg-red-600 text-white shadow-md":alertCount>0?"bg-red-50 text-red-700 border border-red-200 hover:bg-red-100":"text-slate-600 hover:bg-slate-50"}`}>
          <span className="relative flex items-center">
            <Bell className={`w-4 h-4 ${alertCount>0?"animate-pulse":""}`}/>
            {alertCount>0 && <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-red-500 ring-2 ring-white"></span>}
          </span>
          Alerts Center
          {alertCount>0 && (
            <span data-testid="alert-badge" className="ml-auto bg-white text-red-700 rounded-full px-2 py-0.5 text-xs font-bold min-w-[24px] text-center border border-red-200">{alertCount}</span>
          )}
        </NavLink>
      </nav>
      <div className="p-3 border-t border-slate-200">
        <div className="px-3 pb-2"><div className="text-xs text-slate-500">Signed in as</div><div className="text-sm font-medium text-slate-900 truncate">{user?.email||"owner"}</div></div>
        <button data-testid="btn-logout" onClick={logout} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-700 transition-colors"><LogOut className="w-4 h-4"/>Sign out</button>
      </div>
    </aside>
  );
}
