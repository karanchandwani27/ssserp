import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Trash2, Pencil, Wallet } from "lucide-react";
import { toast } from "sonner";

const empty = { name: "", phone: "", address: "", opening_balance: 0 };

export default function Customers() {
  const [rows, setRows] = useState([]);
  const [open, setOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(null);
  const [payAmt, setPayAmt] = useState(0);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);

  const load = () => api.get("/customers").then((r) => setRows(r.data));
  useEffect(() => {
    load();
  }, []);

  const save = async () => {
    try {
      if (editId) await api.put(`/customers/${editId}`, { ...form, opening_balance: Number(form.opening_balance) || 0 });
      else await api.post("/customers", { ...form, opening_balance: Number(form.opening_balance) || 0 });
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
      await api.post("/customers/pay", { customer_id: payOpen.id, amount: Number(payAmt) });
      toast.success("Payment recorded");
      setPayOpen(null);
      setPayAmt(0);
      load();
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    }
  };

  return (
    <div className="space-y-6" data-testid="customers-page">
      <div className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Customers</h1>
          <p className="text-sm text-slate-500 mt-1">Track outstanding credit and record payments.</p>
        </div>
        <button
          data-testid="btn-add-customer"
          onClick={() => {
            setForm(empty);
            setEditId(null);
            setOpen(true);
          }}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
        >
          <Plus className="w-4 h-4" /> Add Customer
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {["Name", "Phone", "Address", "Outstanding", ""].map((h) => (
                <th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((c) => (
              <tr key={c.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 font-medium text-slate-900">{c.name}</td>
                <td className="px-4 py-3 text-slate-600">{c.phone}</td>
                <td className="px-4 py-3 text-slate-600">{c.address}</td>
                <td className="px-4 py-3">
                  {c.outstanding > 0 ? (
                    <span className="text-red-600 font-semibold">{inr(c.outstanding)}</span>
                  ) : (
                    <span className="text-emerald-600">Cleared</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {c.outstanding > 0 && (
                    <button
                      data-testid={`btn-pay-cust-${c.id}`}
                      onClick={() => {
                        setPayOpen(c);
                        setPayAmt(c.outstanding);
                      }}
                      className="p-1.5 rounded-md hover:bg-emerald-50 text-slate-500 hover:text-emerald-700"
                      title="Record payment"
                    >
                      <Wallet className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => {
                      setForm({ name: c.name, phone: c.phone, address: c.address, opening_balance: c.outstanding || 0 });
                      setEditId(c.id);
                      setOpen(true);
                    }}
                    className="p-1.5 rounded-md hover:bg-slate-100 text-slate-500 ml-1"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={async () => {
                      if (window.confirm("Delete customer?")) {
                        await api.delete(`/customers/${c.id}`);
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
        <Modal onClose={() => setOpen(false)} title={editId ? "Edit Customer" : "Add Customer"} onSave={save} testIdSave="save-customer">
          <Row label="Name">
            <input data-testid="cust-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Phone">
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Address">
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={inputCls} />
          </Row>
          <Row label="Opening Balance (₹) — amount customer already owes">
            <input data-testid="cust-opening" type="number" value={form.opening_balance} onChange={(e) => setForm({ ...form, opening_balance: e.target.value })} className={inputCls} placeholder="0 for new customer" />
          </Row>
        </Modal>
      )}
      {payOpen && (
        <Modal onClose={() => setPayOpen(null)} title={`Record Payment · ${payOpen.name}`} onSave={pay} testIdSave="save-payment">
          <div className="text-sm text-slate-600">
            Outstanding: <strong className="text-slate-900">{inr(payOpen.outstanding)}</strong>
          </div>
          <Row label="Amount Received">
            <input
              data-testid="pay-amount"
              type="number"
              value={payAmt}
              onChange={(e) => setPayAmt(e.target.value)}
              className={inputCls}
            />
          </Row>
        </Modal>
      )}
    </div>
  );
}

export const inputCls =
  "w-full h-10 px-3 rounded-lg border border-slate-200 text-sm outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 bg-white";

export const Row = ({ label, children }) => (
  <div>
    <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{label}</div>
    {children}
  </div>
);

export const Modal = ({ title, children, onClose, onSave, testIdSave }) => (
  <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
      <div className="p-6 border-b border-slate-200">
        <h3 className="font-heading text-xl font-semibold text-slate-900">{title}</h3>
      </div>
      <div className="p-6 space-y-4">{children}</div>
      <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
        <button onClick={onClose} className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700">
          Cancel
        </button>
        <button onClick={onSave} data-testid={testIdSave} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium">
          Save
        </button>
      </div>
    </div>
  </div>
);
