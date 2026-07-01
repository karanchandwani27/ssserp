import { useEffect, useState } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { Plus, Trash2, ArrowLeftRight, Warehouse } from "lucide-react";
import { toast } from "sonner";
import { Modal, Row, inputCls } from "@/pages/Customers";

export default function Godowns() {
  const [rows, setRows] = useState([]);
  const [products, setProducts] = useState([]);
  const [transfers, setTransfers] = useState([]);
  const [open, setOpen] = useState(false);
  const [tOpen, setTOpen] = useState(false);
  const [form, setForm] = useState({ name: "", location: "", capacity: 0 });
  const [tForm, setTForm] = useState({ product_id: "", from_godown_id: "", to_godown_id: "", quantity: 0, remarks: "" });

  const load = async () => {
    const [g, p, t] = await Promise.all([api.get("/godowns"), api.get("/products"), api.get("/transfers")]);
    setRows(g.data);
    setProducts(p.data);
    setTransfers(t.data);
  };
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    try {
      await api.post("/godowns", { ...form, capacity: Number(form.capacity) });
      toast.success("Godown created");
      setOpen(false);
      setForm({ name: "", location: "", capacity: 0 });
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const transfer = async () => {
    try {
      await api.post("/transfers", { ...tForm, quantity: Number(tForm.quantity) });
      toast.success("Stock transferred");
      setTOpen(false);
      setTForm({ product_id: "", from_godown_id: "", to_godown_id: "", quantity: 0, remarks: "" });
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  return (
    <div className="space-y-6" data-testid="godowns-page">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Godowns</h1>
          <p className="text-sm text-slate-500 mt-1">Warehouse capacity and stock transfers.</p>
        </div>
        <div className="flex gap-2">
          <button
            data-testid="btn-transfer"
            onClick={() => setTOpen(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            <ArrowLeftRight className="w-4 h-4" /> Transfer Stock
          </button>
          <button
            data-testid="btn-add-godown"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            <Plus className="w-4 h-4" /> Add Godown
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {rows.map((g) => (
          <div key={g.id} className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-start justify-between">
              <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                <Warehouse className="w-5 h-5 text-blue-600" />
              </div>
              <button
                onClick={async () => {
                  if (window.confirm("Delete godown?")) {
                    await api.delete(`/godowns/${g.id}`);
                    load();
                  }
                }}
                className="p-1.5 rounded-md hover:bg-red-50 text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-4 font-heading text-lg font-semibold text-slate-900">{g.name}</div>
            <div className="text-sm text-slate-500">{g.location}</div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <div>
                <div className="text-xs text-slate-500">Current Stock</div>
                <div className="font-semibold text-slate-900">{g.current_stock}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Capacity</div>
                <div className="font-semibold text-slate-900">{g.capacity}</div>
              </div>
            </div>
            <div className="mt-3 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600"
                style={{ width: `${Math.min(100, g.capacity ? (g.current_stock / g.capacity) * 100 : 0)}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="font-heading font-semibold text-lg text-slate-900">Transfer History</h3>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {["Date", "Product", "From", "To", "Qty", "Remarks"].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {transfers.map((t) => (
              <tr key={t.id} className="border-t border-slate-100">
                <td className="px-4 py-3 text-slate-600">{t.date?.slice(0, 10)}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{t.product_name}</td>
                <td className="px-4 py-3 text-slate-600">{t.from_godown_name}</td>
                <td className="px-4 py-3 text-slate-600">{t.to_godown_name}</td>
                <td className="px-4 py-3">{t.quantity}</td>
                <td className="px-4 py-3 text-slate-500">{t.remarks}</td>
              </tr>
            ))}
            {!transfers.length && (
              <tr>
                <td colSpan={6} className="text-center py-8 text-slate-400 text-sm">
                  No transfers yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)} title="Add Godown" onSave={save} testIdSave="save-godown">
          <Row label="Name">
            <input data-testid="god-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Location">
            <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Capacity">
            <input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} className={inputCls} />
          </Row>
        </Modal>
      )}

      {tOpen && (
        <Modal onClose={() => setTOpen(false)} title="Transfer Stock" onSave={transfer} testIdSave="save-transfer">
          <Row label="Product">
            <select
              value={tForm.product_id}
              onChange={(e) => setTForm({ ...tForm, product_id: e.target.value })}
              className={`${inputCls} bg-white`}
            >
              <option value="">Select…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Row>
          <Row label="From Godown">
            <select
              value={tForm.from_godown_id}
              onChange={(e) => setTForm({ ...tForm, from_godown_id: e.target.value })}
              className={`${inputCls} bg-white`}
            >
              <option value="">Select…</option>
              {rows.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </Row>
          <Row label="To Godown">
            <select
              value={tForm.to_godown_id}
              onChange={(e) => setTForm({ ...tForm, to_godown_id: e.target.value })}
              className={`${inputCls} bg-white`}
            >
              <option value="">Select…</option>
              {rows.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </Row>
          <Row label="Quantity">
            <input type="number" value={tForm.quantity} onChange={(e) => setTForm({ ...tForm, quantity: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Remarks">
            <input value={tForm.remarks} onChange={(e) => setTForm({ ...tForm, remarks: e.target.value })} className={inputCls} />
          </Row>
        </Modal>
      )}
    </div>
  );
}
