import { useEffect, useState } from "react";
import api, { inr } from "@/lib/api";
import { FileDown, Printer, FileText } from "lucide-react";
import { exportPdf, exportCsv } from "@/lib/pdf";
import { printReport } from "@/lib/print";

const REPORTS = [
  { key: "inventory", label: "Inventory Report" },
  { key: "sales", label: "Sales Report" },
  { key: "purchases", label: "Purchase Report" },
  { key: "customers", label: "Customer Outstanding" },
  { key: "suppliers", label: "Supplier Outstanding" },
  { key: "salary", label: "Employee Salary" },
  { key: "godowns", label: "Godown Stock" },
  { key: "requests", label: "Product Demand" },
  { key: "fast", label: "Fast Moving" },
  { key: "slow", label: "Slow Moving" },
];

export default function Reports() {
  const [active, setActive] = useState("inventory");
  const [businessName, setBusinessName] = useState("SSS");
  const [data, setData] = useState({});
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    api.get("/config").then((r) => setBusinessName(r.data.business_name));
    Promise.all([
      api.get("/products"),
      api.get("/sales"),
      api.get("/purchases"),
      api.get("/customers"),
      api.get("/suppliers"),
      api.get("/godowns"),
      api.get(`/salary/summary?month=${new Date().toISOString().slice(0, 7)}`),
      api.get("/product-requests"),
      api.get("/dashboard/charts"),
    ]).then(([p, s, pu, c, su, g, sal, req, ch]) => {
      setData({
        products: p.data,
        sales: s.data,
        purchases: pu.data,
        customers: c.data,
        suppliers: su.data,
        godowns: g.data,
        salary: sal.data,
        requests: req.data,
        charts: ch.data,
      });
    });
  }, []);

  const filterDate = (dateStr) => {
    if (!dateStr) return true;
    if (from && dateStr < from) return false;
    if (to && dateStr > to) return false;
    return true;
  };
  const filterQ = (obj, keys) =>
    !q ||
    keys.some((k) => String(obj[k] ?? "").toLowerCase().includes(q.toLowerCase()));

  const buildRows = () => {
    switch (active) {
      case "inventory":
        return {
          columns: ["Product", "Category", "Unit", "Total Qty", "Min", "Retail Price", "Stock Value"],
          rows: (data.products || [])
            .filter((p) => filterQ(p, ["name", "category"]))
            .map((p) => {
              const total = Object.values(p.stock_by_godown || {}).reduce((a, b) => a + b, 0);
              return [p.name, p.category, p.unit, total, p.min_stock, inr(p.retail_price), inr(total * p.retail_price)];
            }),
        };
      case "sales":
        return {
          columns: ["Date", "Customer", "Product", "Qty", "Rate", "Amount", "Mode", "Bill Total"],
          rows: (data.sales || [])
            .filter((s) => filterDate(s.sale_date) && filterQ(s, ["customer_name"]))
            .flatMap((s) => (s.items || []).map((it) => [s.sale_date, s.customer_name, it.product_name, it.quantity, inr(it.price), inr(it.amount), s.payment_mode, inr(s.total)])),
        };
      case "purchases":
        return {
          columns: ["Date", "Supplier", "Product", "Qty", "Rate", "Amount", "Bill Total"],
          rows: (data.purchases || [])
            .filter((p) => filterDate(p.purchase_date) && filterQ(p, ["supplier_name"]))
            .flatMap((p) => (p.items || []).map((it) => [p.purchase_date, p.supplier_name, it.product_name, it.quantity, inr(it.price), inr(it.amount), inr(p.total)])),
        };
      case "customers":
        return {
          columns: ["Customer", "Phone", "Address", "Outstanding"],
          rows: (data.customers || [])
            .filter((c) => filterQ(c, ["name", "phone"]))
            .map((c) => [c.name, c.phone, c.address, inr(c.outstanding)]),
        };
      case "suppliers":
        return {
          columns: ["Supplier", "Phone", "Address", "Payable"],
          rows: (data.suppliers || [])
            .filter((s) => filterQ(s, ["name", "phone"]))
            .map((s) => [s.name, s.phone, s.address, inr(s.payable)]),
        };
      case "salary":
        return {
          columns: ["Employee", "Salary", "Present", "Half", "Absent", "Payable", "Paid", "Balance"],
          rows: (data.salary || []).map((r) => [
            r.name, inr(r.monthly_salary), r.present, r.half_day, r.absent, inr(r.payable), inr(r.paid), inr(r.balance),
          ]),
        };
      case "godowns":
        return {
          columns: ["Godown", "Location", "Capacity", "Current Stock"],
          rows: (data.godowns || []).map((g) => [g.name, g.location, g.capacity, g.current_stock]),
        };
      case "requests":
        return {
          columns: ["Product Requested", "Times Requested", "Last Requested"],
          rows: (data.requests || []).map((r) => [r.product_name, r.count, r.last?.slice(0, 10) || ""]),
        };
      case "fast":
        return {
          columns: ["Product", "Qty Sold (30d)"],
          rows: (data.charts?.fast_moving || []).map((f) => [f.product, f.qty]),
        };
      case "slow":
        return {
          columns: ["Product", "Qty Sold (30d)"],
          rows: (data.charts?.slow_moving || []).map((f) => [f.product, f.qty]),
        };
      default:
        return { columns: [], rows: [] };
    }
  };

  const { columns, rows } = buildRows();
  const activeLabel = REPORTS.find((r) => r.key === active)?.label || "";
  const dateNote = from || to ? `Period: ${from || "…"} to ${to || "…"}` : "";

  return (
    <div className="space-y-6" data-testid="reports-page">
      <div>
        <h1 className="font-heading text-3xl font-semibold text-slate-900">Reports</h1>
        <p className="text-sm text-slate-500 mt-1">Filter, print, and export detailed business reports.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-3 h-fit">
          {REPORTS.map((r) => (
            <button
              key={r.key}
              data-testid={`report-${r.key}`}
              onClick={() => setActive(r.key)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm mb-1 flex items-center gap-2 transition-colors ${
                active === r.key ? "bg-blue-50 text-blue-700 font-medium" : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              <FileText className="w-4 h-4" />
              {r.label}
            </button>
          ))}
        </div>

        <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl">
          <div className="p-4 border-b border-slate-200 flex items-center gap-3 flex-wrap justify-between">
            <div>
              <h3 className="font-heading font-semibold text-lg text-slate-900">{activeLabel}</h3>
              <div className="text-xs text-slate-500">{rows.length} rows</div>
            </div>
            <div className="flex gap-2 flex-wrap">
              <input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-9 px-2 rounded-md border border-slate-200 text-sm"
              />
              <input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-9 px-2 rounded-md border border-slate-200 text-sm"
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search…"
                className="h-9 px-3 rounded-md border border-slate-200 text-sm w-48"
              />
              <button
                data-testid="btn-print-report"
                onClick={() => printReport({ title: activeLabel, businessName, columns, rows, meta: dateNote })}
                className="h-9 px-3 rounded-md border border-slate-200 text-sm inline-flex items-center gap-1 hover:bg-slate-50"
              >
                <Printer className="w-4 h-4" /> Print
              </button>
              <button
                data-testid="btn-pdf-report"
                onClick={() => exportPdf(activeLabel, columns, rows, { subtitle: dateNote })}
                className="h-9 px-3 rounded-md bg-blue-600 text-white text-sm inline-flex items-center gap-1 hover:bg-blue-700"
              >
                <FileDown className="w-4 h-4" /> PDF
              </button>
              <button
                data-testid="btn-csv-report"
                onClick={() => exportCsv(activeLabel, columns, rows)}
                className="h-9 px-3 rounded-md border border-slate-200 text-sm inline-flex items-center gap-1 hover:bg-slate-50"
              >
                CSV
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i} className="border-t border-slate-100 hover:bg-slate-50">
                    {r.map((v, j) => (
                      <td key={j} className="px-4 py-3 text-slate-700">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={columns.length} className="text-center py-12 text-slate-400 text-sm">
                      No data
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
