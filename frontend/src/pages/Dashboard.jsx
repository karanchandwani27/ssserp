import { useEffect, useState } from "react";
import api, { inr } from "@/lib/api";
import KpiCard from "@/components/KpiCard";
import {
  Package,
  Warehouse,
  Boxes,
  Wallet,
  TrendingUp,
  Users,
  Truck,
  AlertTriangle,
  ShoppingBag,
  Bell,
  UserCheck,
  PackageX,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

const COLORS = ["#2563EB", "#10B981", "#F59E0B", "#EF4444", "#8B5CF6", "#06B6D4", "#EC4899"];

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [charts, setCharts] = useState(null);

  useEffect(() => {
    api.get("/dashboard/stats").then((r) => setStats(r.data));
    api.get("/dashboard/charts").then((r) => setCharts(r.data));
  }, []);

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      <div>
        <h1 className="font-heading text-3xl font-semibold text-slate-900">Dashboard</h1>
        <p className="text-sm text-slate-500 mt-1">
          Real-time overview of your inventory, sales and receivables.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        <KpiCard testId="kpi-inventory" label="Total Inventory" value={stats?.total_inventory ?? "—"} icon={Boxes} tone="blue" />
        <KpiCard testId="kpi-products" label="Total Products" value={stats?.total_products ?? "—"} icon={Package} tone="blue" />
        <KpiCard testId="kpi-godowns" label="Godowns" value={stats?.total_godowns ?? "—"} icon={Warehouse} tone="slate" />
        <KpiCard testId="kpi-stock-value" label="Stock Value" value={stats ? inr(stats.total_stock_value) : "—"} icon={Wallet} tone="green" />
        <KpiCard testId="kpi-sales-today" label="Today's Sales" value={stats ? inr(stats.sales_today) : "—"} icon={TrendingUp} tone="green" />
        <KpiCard testId="kpi-sales-month" label="Monthly Sales" value={stats ? inr(stats.sales_month) : "—"} icon={ShoppingBag} tone="green" />
        <KpiCard testId="kpi-cust-pending" label="Customer Dues" value={stats ? inr(stats.pending_customer_payments) : "—"} icon={Users} tone="amber" />
        <KpiCard testId="kpi-sup-pending" label="Supplier Payables" value={stats ? inr(stats.pending_supplier_payments) : "—"} icon={Truck} tone="amber" />
        <KpiCard testId="kpi-low-stock" label="Low Stock" value={stats?.low_stock_count ?? "—"} icon={AlertTriangle} tone="amber" />
        <KpiCard testId="kpi-out-stock" label="Out of Stock" value={stats?.out_of_stock_count ?? "—"} icon={PackageX} tone="red" />
        <KpiCard testId="kpi-emp-today" label="Employees Present" value={stats?.employees_present ?? "—"} icon={UserCheck} tone="blue" />
        <KpiCard testId="kpi-alerts" label="Important Alerts" value={stats?.alerts_count ?? "—"} icon={Bell} tone="red" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-heading font-semibold text-lg text-slate-900">Monthly Sales Trend</h3>
            <span className="text-xs text-slate-400">Last 6 months</span>
          </div>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={charts?.sales_trend || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip formatter={(v) => inr(v)} />
              <Line type="monotone" dataKey="total" stroke="#2563EB" strokeWidth={2.5} dot={{ r: 4, fill: "#2563EB" }} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">Category Mix</h3>
          <ResponsiveContainer width="100%" height={280}>
            <PieChart>
              <Pie
                data={charts?.category_distribution || []}
                dataKey="value"
                nameKey="category"
                innerRadius={50}
                outerRadius={90}
                paddingAngle={2}
              >
                {(charts?.category_distribution || []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
              <Legend iconType="circle" fontSize={12} />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">Inventory by Godown</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={charts?.inventory_by_godown || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="godown" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip />
              <Bar dataKey="quantity" fill="#10B981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">Fast Moving</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={charts?.fast_moving || []} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
              <XAxis type="number" stroke="#94a3b8" fontSize={12} />
              <YAxis type="category" dataKey="product" stroke="#94a3b8" fontSize={11} width={110} />
              <Tooltip />
              <Bar dataKey="qty" fill="#2563EB" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="font-heading font-semibold text-lg text-slate-900 mb-4">Slow Moving</h3>
          {charts?.slow_moving?.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={charts.slow_moving} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" horizontal={false} />
                <XAxis type="number" stroke="#94a3b8" fontSize={12} />
                <YAxis type="category" dataKey="product" stroke="#94a3b8" fontSize={11} width={110} />
                <Tooltip />
                <Bar dataKey="qty" fill="#F59E0B" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-[240px] flex items-center justify-center text-sm text-slate-400">
              Not enough sales data yet
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
