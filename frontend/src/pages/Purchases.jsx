import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { printBill } from "@/lib/print";

const empty = {
  supplier_id: "",
  product_id: "",
  quantity: 1,
  unit: "pcs",
  purchase_price: 0,
  godown_id: "",
  freight: 0,
  paid: false,
  purchase_date: new Date().toISOString().slice(0, 10),
  remarks: "",
};

export default function Purchases() {
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [businessName, setBusinessName] = useState("SSS");

  const load = async () => {
    const [r, s, p, g, c] = await Promise.all([
      api.get("/purchases"),
      api.get("/suppliers"),
      api.get("/products"),
      api.get("/godowns"),
      api.get("/config"),
    ]);
    setRows(r.data);
    setSuppliers(s.data);
    setProducts(p.data);
    setGodowns(g.data);
    setBusinessName(c.data.business_name);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    try {
      await api.post("/purchases", {
        ...form,
        quantity: Number(form.quantity),
        purchase_price: Number(form.purchase_price),
        freight: Number(form.freight),
      });
      toast.success("Purchase recorded · stock updated");
      setOpen(false);
      setForm(empty);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this purchase? Stock will be reversed.")) return;
    await api.delete(`/purchases/${id}`);
    toast.success("Deleted");
    load();
  };

  const printOne = (p) => {
    const sup = suppliers.find((s) => s.id === p.supplier_id);
    printBill({
      title: "PURCHASE BILL",
      businessName,
      docNo: `PO-${p.id.slice(0, 8).toUpperCase()}`,
      date: p.purchase_date,
      party: p.supplier_name,
      address: sup?.address || "",
      items: [
        {
          name: p.product_name,
          qty: p.quantity,
          unit: p.unit,
          rate: p.purchase_price,
          amount: p.quantity * p.purchase_price,
        },
      ],
      extra: {
        partyLabel: "Supplier",
        freight: p.freight,
        rightBox: `<div class="label">Godown</div><div class="name">${p.godown_name}</div>`,
      },
      footerNote: p.due > 0 ? `Amount Due: ${inr(p.due)} · Due date: ${p.due_date}` : "Paid in full",
    });
  };

  return (
    <div className="space-y-6" data-testid="purchases-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Purchases</h1>
          <p className="text-sm text-slate-500 mt-1">
            Record fresh stock arrivals. Inventory updates automatically.
          </p>
        </div>
        <button
          data-testid="btn-add-purchase"
          onClick={() => {
            setForm(empty);
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Purchase
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-600">
                {["Date", "Supplier", "Product", "Godown", "Qty", "Rate", "Freight", "Total", "Due", ""].map((h) => (
                  <th key={h} className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-600">{p.purchase_date}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{p.supplier_name}</td>
                  <td className="px-4 py-3 text-slate-700">{p.product_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.godown_name}</td>
                  <td className="px-4 py-3 text-slate-600">{p.quantity} {p.unit}</td>
                  <td className="px-4 py-3 text-slate-600">{inr(p.purchase_price)}</td>
                  <td className="px-4 py-3 text-slate-600">{inr(p.freight)}</td>
                  <td className="px-4 py-3 font-medium text-slate-900">{inr(p.total)}</td>
                  <td className="px-4 py-3">
                    {p.due > 0 ? (
                      <span className="bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        {inr(p.due)}
                      </span>
                    ) : (
                      <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">
                        Paid
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    <button
                      data-testid={`btn-print-purchase-${p.id}`}
                      onClick={() => printOne(p)}
                      className="p-1.5 rounded-md hover:bg-blue-50 text-slate-500 hover:text-blue-600"
                      title="Print bill"
                    >
                      <Printer className="w-4 h-4" />
                    </button>
                    <button
                      data-testid={`btn-del-purchase-${p.id}`}
                      onClick={() => remove(p.id)}
                      className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={10} className="text-center py-12 text-slate-400 text-sm">
                    No purchases recorded yet.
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
              <h3 className="font-heading text-xl font-semibold text-slate-900">New Purchase</h3>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4">
              <SelectField
                label="Supplier"
                testId="purchase-supplier"
                value={form.supplier_id}
                onChange={(v) => setForm({ ...form, supplier_id: v })}
                options={suppliers.map((s) => ({ v: s.id, l: s.name }))}
              />
              <Field label="Purchase Date">
                <input
                  type="date"
                  value={form.purchase_date}
                  onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <SelectField
                label="Product"
                testId="purchase-product"
                value={form.product_id}
                onChange={(v) => {
                  const p = products.find((x) => x.id === v);
                  setForm({ ...form, product_id: v, unit: p?.unit || "pcs", purchase_price: p?.wholesale_price || 0 });
                }}
                options={products.map((p) => ({ v: p.id, l: p.name }))}
              />
              <SelectField
                label="Godown"
                testId="purchase-godown"
                value={form.godown_id}
                onChange={(v) => setForm({ ...form, godown_id: v })}
                options={godowns.map((g) => ({ v: g.id, l: g.name }))}
              />
              <Field label="Quantity">
                <input
                  type="number"
                  data-testid="purchase-qty"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Purchase Price">
                <input
                  type="number"
                  data-testid="purchase-price"
                  value={form.purchase_price}
                  onChange={(e) => setForm({ ...form, purchase_price: e.target.value })}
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
              <Field label="Payment Status">
                <select
                  value={form.paid ? "paid" : "credit"}
                  onChange={(e) => setForm({ ...form, paid: e.target.value === "paid" })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400 bg-white"
                >
                  <option value="credit">On Credit (15 days)</option>
                  <option value="paid">Paid Now</option>
                </select>
              </Field>
              <Field label="Remarks" span>
                <input
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <div className="col-span-2 bg-blue-50 border border-blue-100 rounded-lg p-3 text-sm text-blue-900">
                Total:{" "}
                <span className="font-semibold">
                  {inr(Number(form.quantity) * Number(form.purchase_price) + Number(form.freight))}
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
                data-testid="save-purchase"
                onClick={save}
                className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                Save Purchase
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
      className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400 bg-white"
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
