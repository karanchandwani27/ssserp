import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Pencil, Trash2, Package, AlertTriangle } from "lucide-react";
import { toast } from "sonner";

const empty = {
  name: "",
  category: "General",
  unit: "pcs",
  min_stock: 0,
  wholesale_price: 0,
  semi_wholesale_price: 0,
  retail_price: 0,
  stock_by_godown: {},
};

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [q, setQ] = useState("");

  const load = async () => {
    const [p, g] = await Promise.all([api.get("/products"), api.get("/godowns")]);
    setProducts(p.data);
    setGodowns(g.data);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    try {
      const payload = { ...form };
      Object.keys(payload.stock_by_godown).forEach((k) => {
        payload.stock_by_godown[k] = Number(payload.stock_by_godown[k]) || 0;
      });
      ["min_stock", "wholesale_price", "semi_wholesale_price", "retail_price"].forEach(
        (k) => (payload[k] = Number(payload[k]) || 0)
      );
      if (editId) await api.put(`/products/${editId}`, payload);
      else await api.post("/products", payload);
      toast.success(editId ? "Product updated" : "Product added");
      setOpen(false);
      setForm(empty);
      setEditId(null);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const edit = (p) => {
    setForm({
      name: p.name,
      category: p.category,
      unit: p.unit,
      min_stock: p.min_stock,
      wholesale_price: p.wholesale_price,
      semi_wholesale_price: p.semi_wholesale_price,
      retail_price: p.retail_price,
      stock_by_godown: { ...(p.stock_by_godown || {}) },
    });
    setEditId(p.id);
    setOpen(true);
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    await api.delete(`/products/${id}`);
    toast.success("Deleted");
    load();
  };

  const filtered = products.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q.toLowerCase()) ||
      p.category.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="space-y-6" data-testid="inventory-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Inventory</h1>
          <p className="text-sm text-slate-500 mt-1">
            Products across all godowns with pricing tiers and stock levels.
          </p>
        </div>
        <button
          data-testid="btn-add-product"
          onClick={() => {
            setForm(empty);
            setEditId(null);
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <input
            data-testid="inventory-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search products..."
            className="h-9 px-3 rounded-lg border border-slate-200 text-sm w-full max-w-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
          />
          <div className="text-xs text-slate-500">{filtered.length} products</div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-left text-slate-600">
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Product</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Unit</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Total Qty</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Min</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Wholesale</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Semi</th>
                <th className="px-4 py-3 font-semibold text-xs uppercase tracking-wider">Retail</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const total = Object.values(p.stock_by_godown || {}).reduce((a, b) => a + b, 0);
                const isLow = total > 0 && total <= p.min_stock;
                const isOut = total === 0;
                return (
                  <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                          <Package className="w-4 h-4 text-blue-600" />
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">{p.name}</div>
                          <div className="text-xs text-slate-500">
                            {Object.entries(p.stock_by_godown || {})
                              .map(([gid, q]) => {
                                const g = godowns.find((x) => x.id === gid);
                                return g ? `${g.name}: ${q}` : null;
                              })
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.category}</td>
                    <td className="px-4 py-3 text-slate-600">{p.unit}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-slate-900">{total}</span>
                        {isOut && (
                          <span className="bg-red-50 text-red-700 border border-red-200 rounded-full px-2 py-0.5 text-[10px] font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" /> OUT
                          </span>
                        )}
                        {isLow && (
                          <span className="bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            LOW
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{p.min_stock}</td>
                    <td className="px-4 py-3 text-slate-600">{inr(p.wholesale_price)}</td>
                    <td className="px-4 py-3 text-slate-600">{inr(p.semi_wholesale_price)}</td>
                    <td className="px-4 py-3 text-slate-900 font-medium">{inr(p.retail_price)}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        data-testid={`btn-edit-${p.id}`}
                        onClick={() => edit(p)}
                        className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        data-testid={`btn-del-${p.id}`}
                        onClick={() => remove(p.id)}
                        className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {!filtered.length && (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400 text-sm">
                    No products yet. Click "Add Product" to get started.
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
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-heading text-xl font-semibold text-slate-900">
                {editId ? "Edit Product" : "Add Product"}
              </h3>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>
            <div className="p-6 grid grid-cols-2 gap-4 max-h-[70vh] overflow-y-auto">
              <Field label="Product Name" span>
                <input
                  data-testid="product-name"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
                />
              </Field>
              <Field label="Category">
                <input
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Unit">
                <input
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Minimum Stock">
                <input
                  type="number"
                  value={form.min_stock}
                  onChange={(e) => setForm({ ...form, min_stock: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Wholesale Price">
                <input
                  type="number"
                  value={form.wholesale_price}
                  onChange={(e) => setForm({ ...form, wholesale_price: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Semi Wholesale Price">
                <input
                  type="number"
                  value={form.semi_wholesale_price}
                  onChange={(e) => setForm({ ...form, semi_wholesale_price: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <Field label="Retail Price">
                <input
                  type="number"
                  value={form.retail_price}
                  onChange={(e) => setForm({ ...form, retail_price: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400"
                />
              </Field>
              <div className="col-span-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                  Opening Stock by Godown
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {godowns.map((g) => (
                    <div key={g.id} className="flex items-center gap-3 border border-slate-200 rounded-lg px-3 py-2">
                      <div className="text-sm text-slate-700 flex-1">{g.name}</div>
                      <input
                        type="number"
                        value={form.stock_by_godown[g.id] ?? 0}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            stock_by_godown: { ...form.stock_by_godown, [g.id]: e.target.value },
                          })
                        }
                        className="w-24 h-8 px-2 rounded-md border border-slate-200 text-sm outline-none focus:border-blue-400"
                      />
                    </div>
                  ))}
                </div>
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
                data-testid="save-product"
                onClick={save}
                className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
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
