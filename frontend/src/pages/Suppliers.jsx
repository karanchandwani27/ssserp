import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Trash2, Pencil, Wallet } from "lucide-react";
import { toast } from "sonner";
import { Modal, Row, inputCls } from "@/pages/Customers";

const empty = { name: "", phone: "", address: "", opening_balance: 0 };

export default function Suppliers() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(null);
  const [payAmt, setPayAmt] = useState(0);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);

  const load = () => api.get("/suppliers").then((r) => setRows(r.data));
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    try {
      if (editId) await api.put(`/suppliers/${editId}`, { ...form, opening_balance: Number(form.opening_balance) || 0 });
      else await api.post("/suppliers", { ...form, opening_balance: Number(form.opening_balance) || 0 });
      toast.success("Saved");
      setOpen(false);
      setForm(empty);
      setEditId(null);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  const pay = async () => {
    try {
      await api.post("/suppliers/pay", { supplier_id: payOpen.id, amount: Number(payAmt) });
      toast.success("Payment recorded");
      setPayOpen(null);
      setPayAmt(0);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  return (
    <div className="space-y-6" data-testid="suppliers-page">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Suppliers</h1>
          <p className="text-sm text-slate-500 mt-1">Track payables and record supplier payments.</p>
        </div>
        <button
          data-testid="btn-add-supplier"
          onClick={() => {
            setForm(empty);
            setEditId(null);
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Add Supplier
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {["Name", "Phone", "Address", "Payable", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{s.name}</td>
                <td className="px-4 py-3 text-slate-600">{s.phone}</td>
                <td className="px-4 py-3 text-slate-600">{s.address}</td>
                <td className="px-4 py-3">
                  {s.payable > 0 ? (
                    <span className="text-amber-700 font-semibold">{inr(s.payable)}</span>
                  ) : (
                    <span className="text-emerald-600">Cleared</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {s.payable > 0 && (
                    <button
                      data-testid={`btn-pay-sup-${s.id}`}
                      onClick={() => {
                        setPayOpen(s);
                        setPayAmt(s.payable);
                      }}
                      className="p-1.5 rounded-md hover:bg-emerald-50 text-slate-500 hover:text-emerald-700"
                    >
                      <Wallet className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setForm({ name: s.name, phone: s.phone, address: s.address, opening_balance: s.payable || 0 });
                      setEditId(s.id);
                      setOpen(true);
                    }}
                    className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 ml-1"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      if (window.confirm("Delete supplier?")) {
                        await api.delete(`/suppliers/${s.id}`);
                        load();
                      }
                    }}
                    className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {open && (
        <Modal onClose={() => setOpen(false)} title={editId ? "Edit Supplier" : "Add Supplier"} onSave={save} testIdSave="save-supplier">
          <Row label="Name">
            <input data-testid="sup-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Phone">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Address">
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Opening Balance (₹) — amount we already owe supplier">
            <input data-testid="sup-opening" type="number" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className={inputCls} placeholder="0 for new supplier" />
          </Row>
        </Modal>
      )}
      {payOpen && (
        <Modal onClose={() => setPayOpen(null)} title={`Pay Supplier · ${payOpen.name}`} onSave={pay} testIdSave="save-sup-payment">
          <div className="text-sm text-slate-600">
            Payable: <strong className="text-slate-900">{inr(payOpen.payable)}</strong>
          </div>
          <Row label="Amount Paid">
            <input type="number" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} className={inputCls} />
          </Row>
        </Modal>
      )}
    </div>
  );
}
