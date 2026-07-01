import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Printer, Trash2, AlertCircle } from "lucide-react";
import { toast } from "sonner";
import { printBill } from "@/lib/print";

const empty = {
  customer_id: "",
  product_id: "",
  quantity: 1,
  unit: "pcs",
  selling_price: 0,
  godown_id: "",
  freight: 0,
  payment_mode: "Cash",
  sale_date: new Date().toISOString().slice(0, 10),
  remarks: "",
};

const priceTierLabel = { wholesale: "Wholesale", semi: "Semi-Wholesale", retail: "Retail" };

export default function Sales() {
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [priceTier, setPriceTier] = useState("retail");
  const [businessName, setBusinessName] = useState("SSS");
  const [reqOpen, setReqOpen] = useState(false);
  const [reqName, setReqName] = useState("");

  const load = async () => {
    const [r, c, p, g, cfg] = await Promise.all([
      api.get("/sales"),
      api.get("/customers"),
      api.get("/products"),
      api.get("/godowns"),
      api.get("/config"),
    ]);
    setRows(r.data);
    setCustomers(c.data);
    setProducts(p.data);
    setGodowns(g.data);
    setBusinessName(cfg.data.business_name);
  };
  useEffect(() => {
    load();
  }, []);

  const selectedProduct = products.find((p) => p.id === form.product_id);
  const selectedCustomer = customers.find((c) => c.id === form.customer_id);

  const applyPriceTier = (tier, productId = form.product_id) => {
    const p = products.find((x) => x.id === productId);
    if (!p) return;
    const price =
      tier === "wholesale" ? p.wholesale_price : tier === "semi" ? p.semi_wholesale_price : p.retail_price;
    setPriceTier(tier);
    setForm((f) => ({ ...f, selling_price: price }));
  };

  const save = async () => {
    try {
      const payload = {
        ...form,
        quantity: Number(form.quantity),
        selling_price: Number(form.selling_price),
        freight: Number(form.freight),
      };
      const { data } = await api.post("/sales", payload);
      toast.success("Sale recorded");
      setOpen(false);
      setForm(empty);
      load();
      // offer print
      setTimeout(() => {
        if (window.confirm("Sale saved! Print bill now?")) printOne(data);
      }, 100);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this sale? Stock will be restored.")) return;
    await api.delete(`/sales/${id}`);
    toast.success("Deleted");
    load();
  };

  const printOne = (s) => {
    const cust = customers.find((c) => c.id === s.customer_id);
    printBill({
      title: "SALES INVOICE",
      businessName,
      docNo: `INV-${s.id.slice(0, 8).toUpperCase()}`,
      date: s.sale_date,
      party: s.customer_name,
      address: cust?.address || "",
      items: [
        {
          name: s.product_name,
          qty: s.quantity,
          unit: s.unit,
          rate: s.selling_price,
          amount: s.quantity * s.selling_price,
        },
      ],
      extra: {
        partyLabel: "Bill To",
        freight: s.freight,
        rightBox: `<div class="label">Payment</div><div class="name">${s.payment_mode}</div><div class="addr">Godown: ${s.godown_name}</div>`,
      },
      footerNote:
        s.payment_mode === "Credit"
          ? `Credit sale · Due Amount: ${inr(s.due)} · Due by: ${s.due_date}`
          : `Paid via ${s.payment_mode}. Thank you for your business!`,
    });
  };

  const submitRequest = async () => {
    if (!reqName.trim()) return;
    await api.post("/product-requests", { product_name: reqName.trim() });
    toast.success("Product request recorded");
    setReqName("");
    setReqOpen(false);
  };

  return (
    <div className="space-y-6" data-testid="sales-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Sales</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quick sales entry with instant credit tracking and printable invoices.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setReqOpen(true)}
            data-testid="btn-record-request"
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Record Unavailable Product
          </button>
          <button
            data-testid="btn-add-sale"
            onClick={() => {
              setForm(empty);
              setPriceTier("retail");
              setOpen(true);
            }}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Sale
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-600">
                {["Date", "Customer", "Product", "Qty", "Rate", "Total", "Mode", "Due", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">{s.sale_date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{s.customer_name}</td>
                  <td className="px-4 py-3 text-slate-700">{s.product_name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {s.quantity} {s.unit}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{inr(s.selling_price)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{inr(s.total)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${
                        s.payment_mode === "Credit"
                          ? "bg-amber-50 text-amber-700 border-amber-200"
                          : s.payment_mode === "Cash"
                          ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                          : "bg-blue-50 text-blue-700 border-blue-200"
                      }`}
                    >
                      {s.payment_mode}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {s.due > 0 ? (
                      <span className="text-red-600 font-medium">{inr(s.due)}</span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      data-testid={`btn-print-sale-${s.id}`}
                      onClick={() => printOne(s)}
                      className="p-1.5 rounded-md hover:bg-blue-50 text-slate-500 hover:text-blue-600"
                      title="Print invoice"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      data-testid={`btn-del-sale-${s.id}`}
                      onClick={() => remove(s.id)}
                      className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400 text-sm">
                    No sales yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl shadow-xl">
            <div className="p-6 border-b border-slate-200">
              <h3 className="font-heading text-xl font-semibold text-slate-900">New Sale</h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
              <SelectField
                label="Customer"
                testId="sale-customer"
                value={form.customer_id}
                onChange={(v) => setForm({ ...form, customer_id: v })}
                options={customers.map((c) => ({ v: c.id, l: c.name }))}
              />
              <Field label="Sale Date">
                <input
                  type="date"
                  value={form.sale_date}
                  onChange={(e) => setForm({ ...form, sale_date: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>

              {selectedCustomer && selectedCustomer.outstanding > 0 && (
                <div
                  data-testid="outstanding-warning"
                  className="col-span-2 bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 flex items-start gap-2 text-sm"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                  <div>
                    <strong>{selectedCustomer.name}</strong> has an outstanding balance of{" "}
                    <strong>{inr(selectedCustomer.outstanding)}</strong>. Please review before selling on credit.
                  </div>
                </div>
              )}

              <SelectField
                label="Product"
                testId="sale-product"
                value={form.product_id}
                onChange={(v) => {
                  const p = products.find((x) => x.id === v);
                  setForm((f) => ({ ...f, product_id: v, unit: p?.unit || "pcs" }));
                  applyPriceTier(priceTier, v);
                }}
                options={products.map((p) => ({ v: p.id, l: p.name }))}
              />
              <SelectField
                label="Godown"
                testId="sale-godown"
                value={form.godown_id}
                onChange={(v) => setForm({ ...form, godown_id: v })}
                options={godowns.map((g) => ({
                  v: g.id,
                  l: `${g.name} (avail: ${selectedProduct?.stock_by_godown?.[g.id] ?? 0})`,
                }))}
              />

              <Field label="Price Tier" span>
                <div className="flex gap-2">
                  {Object.keys(priceTierLabel).map((k) => (
                    <button
                      key={k}
                      type="button"
                      data-testid={`price-tier-${k}`}
                      onClick={() => applyPriceTier(k)}
                      className={`flex-1 h-9 rounded-lg text-sm font-medium border transition-colors ${
                        priceTier === k
                          ? "bg-blue-600 text-white border-blue-600"
                          : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      {priceTierLabel[k]}
                      {selectedProduct && (
                        <span className="ml-1 opacity-75 text-xs">
                          {inr(
                            k === "wholesale"
                              ? selectedProduct.wholesale_price
                              : k === "semi"
                              ? selectedProduct.semi_wholesale_price
                              : selectedProduct.retail_price
                          )}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </Field>

              <Field label="Quantity">
                <input
                  type="number"
                  data-testid="sale-qty"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Selling Price">
                <input
                  type="number"
                  data-testid="sale-price"
                  value={form.selling_price}
                  onChange={(e) => setForm({ ...form, selling_price: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Freight">
                <input
                  type="number"
                  value={form.freight}
                  onChange={(e) => setForm({ ...form, freight: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Payment Mode">
                <select
                  data-testid="sale-mode"
                  value={form.payment_mode}
                  onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400"
                >
                  <option>Cash</option>
                  <option>Credit</option>
                  <option>Online</option>
                </select>
              </Field>

              <div className="col-span-2 bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm text-blue-900">
                Total:{" "}
                <span className="font-semibold">
                  {inr(Number(form.quantity) * Number(form.selling_price) + Number(form.freight))}
                </span>
              </div>
            </div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setOpen(false)}
                className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                data-testid="save-sale"
                onClick={save}
                className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                Save Sale
              </button>
            </div>
          </div>
        </div>
      )}

      {reqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-slate-200">
              <h3 className="font-heading text-xl font-semibold text-slate-900">Record Product Request</h3>
              <p className="text-sm text-slate-500 mt-1">
                Log a product a customer asked for but wasn't in stock.
              </p>
            </div>
            <div className="p-6">
              <input
                data-testid="request-name"
                value={reqName}
                onChange={(e) => setReqName(e.target.value)}
                placeholder="e.g. Amul Butter 500g"
                className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
              />
            </div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
              <button
                onClick={() => setReqOpen(false)}
                className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={submitRequest}
                data-testid="save-request"
                className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Field = ({ label, children, span }) => (
  <div className={span ? "col-span-2" : ""}>
    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{label}</div>
    {children}
  </div>
);

const SelectField = ({ label, value, onChange, options, testId }) => (
  <Field label={label}>
    <select
      data-testid={testId}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400"
    >
      <option value="">Select…</option>
      {options.map((o) => (
        <option key={o.v} value={o.v}>
          {o.l}
        </option>
      ))}
    </select>
  </Field>
);
