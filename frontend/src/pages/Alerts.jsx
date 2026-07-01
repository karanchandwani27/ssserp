import { useEffect, useState } from "react";
import api, { inr } from "@/lib/api";
import { AlertTriangle, PackageX, Clock, Truck, TrendingUp } from "lucide-react";

export default function Alerts() {
  const [data, setData] = useState(null);
  useEffect(() => {
    api.get("/alerts").then((r) => setData(r.data));
  }, []);
  if (!data) return <div className="text-slate-500">Loading…</div>;

  const Section = ({ title, icon: Icon, tone, items, render }) => (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-3">
        <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${tone}`}>
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="font-heading font-semibold text-lg text-slate-900">
          {title} <span className="text-slate-400 text-sm font-normal ml-1">({items.length})</span>
        </h3>
      </div>
      <div className="divide-y divide-slate-100">
        {items.length ? items.map(render) : <div className="p-6 text-sm text-slate-400 text-center">All clear</div>}
      </div>
    </div>
  );

  return (
    <div className="space-y-6" data-testid="alerts-page">
      <div>
        <h1 className="font-heading text-3xl font-semibold text-slate-900">Alerts Center</h1>
        <p className="text-sm text-slate-500 mt-1">Everything that needs your attention, right now.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Section
          title="Out of Stock"
          icon={PackageX}
          tone="bg-red-50 text-red-700"
          items={data.out_of_stock}
          render={(p) => (
            <div key={p.id} className="px-6 py-3 flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-900">{p.name}</div>
                <div className="text-xs text-slate-500">Minimum required: {p.min_stock}</div>
              </div>
              <span className="bg-red-50 text-red-700 border border-red-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                🔴 Critical
              </span>
            </div>
          )}
        />
        <Section
          title="Low Stock"
          icon={AlertTriangle}
          tone="bg-amber-50 text-amber-700"
          items={data.low_stock}
          render={(p) => (
            <div key={p.id} className="px-6 py-3 flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-900">{p.name}</div>
                <div className="text-xs text-slate-500">
                  Current: {p.total} · Minimum: {p.min_stock}
                </div>
              </div>
              <span className="bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                🟠 Warning
              </span>
            </div>
          )}
        />
        <Section
          title="Customer Payments Overdue"
          icon={Clock}
          tone="bg-red-50 text-red-700"
          items={data.overdue_customers}
          render={(a, i) => (
            <div key={i} className="px-6 py-3 flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-900">{a.customer_name}</div>
                <div className="text-xs text-slate-500">
                  Sale date: {a.sale_date} · {a.overdue_days} days overdue
                </div>
              </div>
              <span className="text-red-600 font-semibold">{inr(a.amount)}</span>
            </div>
          )}
        />
        <Section
          title="Supplier Payments Due"
          icon={Truck}
          tone="bg-amber-50 text-amber-700"
          items={data.overdue_suppliers}
          render={(a, i) => (
            <div key={i} className="px-6 py-3 flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-900">{a.supplier_name}</div>
                <div className="text-xs text-slate-500">
                  Purchase: {a.purchase_date} · {a.overdue_days} days overdue
                </div>
              </div>
              <span className="text-amber-700 font-semibold">{inr(a.amount)}</span>
            </div>
          )}
        />
        <Section
          title="Frequently Requested (Not Stocked)"
          icon={TrendingUp}
          tone="bg-blue-50 text-blue-700"
          items={data.frequent_requests}
          render={(r, i) => (
            <div key={i} className="px-6 py-3 flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-900">{r.product_name}</div>
                <div className="text-xs text-slate-500">Requested {r.count} times · Consider stocking</div>
              </div>
              <span className="bg-blue-50 text-blue-700 border border-blue-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                High Demand
              </span>
            </div>
          )}
        />
      </div>
    </div>
  );
}
