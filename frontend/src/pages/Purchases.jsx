import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Printer, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { printBill } from "@/lib/print";

const emptyLine = { product_id: "", quantity: 1, unit: "pcs", price: 0, godown_id: "" };

export default function Purchases() {
  const [rows, setRows] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [businessName, setBusinessName] = useState("SSS");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    supplier_id: "", items: [{ ...emptyLine }], freight: 0, paid: false,
    purchase_date: new Date().toISOString().slice(0, 10), remarks: "",
  });

  const load = async () => {
    const [r, s, p, g, cfg] = await Promise.all([
      api.get("/purchases"), api.get("/suppliers"), api.get("/products"), api.get("/godowns"), api.get("/config"),
    ]);
    setRows(r.data); setSuppliers(s.data); setProducts(p.data); setGodowns(g.data);
    setBusinessName(cfg.data.business_name);
  };
  useEffect(() => { load(); }, []);

  const subtotal = form.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.price) || 0), 0);
  const total = subtotal + Number(form.freight || 0);

  const updateLine = (i, patch) => {
    const items = [...form.items]; items[i] = { ...items[i], ...patch };
    setForm({ ...form, items });
  };

  const save = async () => {
    try {
      const payload = {
        ...form, freight: Number(form.freight) || 0,
        items: form.items
          .filter((it) => it.product_id && it.godown_id && Number(it.quantity) > 0)
          .map((it) => ({ ...it, quantity: Number(it.quantity), price: Number(it.price) })),
      };
      if (!payload.items.length) return toast.error("Add at least one line item");
      const { data } = await api.post("/purchases", payload);
      toast.success("Purchase saved · stock updated");
      setOpen(false); load();
      setTimeout(() => { if (window.confirm("Print bill now?")) printOne(data); }, 100);
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this purchase? Stock will be reversed.")) return;
    await api.delete(`/purchases/${id}`); toast.success("Deleted"); load();
  };

  const printOne = (p) => {
    const sup = suppliers.find((s) => s.id === p.supplier_id);
    printBill({
      title: "PURCHASE BILL", businessName,
      docNo: `PO-${p.id.slice(0, 8).toUpperCase()}`, date: p.purchase_date,
      party: p.supplier_name, address: sup?.address || "",
      items: (p.items || []).map((it) => ({ name: it.product_name, qty: it.quantity, unit: it.unit, rate: it.price, amount: it.amount })),
      extra: { partyLabel: "Supplier", freight: p.freight },
      footerNote: p.due > 0 ? `Amount Due: ${inr(p.due)} · Due date: ${p.due_date}` : "Paid in full",
    });
  };

  const openNew = () => {
    setForm({ supplier_id: "", items: [{ ...emptyLine }], freight: 0, paid: false, purchase_date: new Date().toISOString().slice(0, 10), remarks: "" });
    setOpen(true);
  };

  return (
    <div className="space-y-6" data-testid="purchases-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div><h1 className="font-heading text-3xl font-semibold text-slate-900">Purchases</h1><p className="text-sm text-slate-500 mt-1">Multi-item purchase bills. Inventory updates automatically.</p></div>
        <button data-testid="btn-add-purchase" onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"><Plus className="w-4 h-4"/>New Purchase</button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>{["Date","Supplier","Items","Total","Due",""].map(h=>(<th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">{h}</th>))}</tr>
          </thead>
          <tbody>
            {rows.map((p)=>(
              <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{p.purchase_date}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{p.supplier_name}</td>
                <td className="px-4 py-3 text-slate-700"><div className="text-sm">{p.items?.length||0} item{(p.items?.length||0)!==1?"s":""}</div><div className="text-xs text-slate-500 truncate max-w-xs">{(p.items||[]).map(i=>i.product_name).join(", ")}</div></td>
                <td className="px-4 py-3 font-medium text-slate-900">{inr(p.total)}</td>
                <td className="px-4 py-3">{p.due>0?<span className="bg-amber-50 text-amber-700 border border-amber-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">{inr(p.due)}</span>:<span className="bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full px-2.5 py-0.5 text-xs font-semibold">Paid</span>}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap"><button data-testid={`btn-print-purchase-${p.id}`} onClick={()=>printOne(p)} className="p-1.5 rounded-md hover:bg-blue-50 text-slate-500 hover:text-blue-600"><Printer className="w-4 h-4"/></button><button data-testid={`btn-del-purchase-${p.id}`} onClick={()=>remove(p.id)} className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"><Trash2 className="w-4 h-4"/></button></td>
              </tr>
            ))}
            {!rows.length && (<tr><td colSpan={6} className="text-center py-12 text-slate-400 text-sm">No purchases recorded yet.</td></tr>)}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between"><h3 className="font-heading text-xl font-semibold text-slate-900">New Purchase Bill</h3><button onClick={()=>setOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5"/></button></div>
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-4">
                <div><Label>Supplier</Label><select data-testid="purchase-supplier" value={form.supplier_id} onChange={(e)=>setForm({...form,supplier_id:e.target.value})} className={sel}><option value="">Select…</option>{suppliers.map(s=>(<option key={s.id} value={s.id}>{s.name}</option>))}</select></div>
                <div><Label>Purchase Date</Label><input type="date" value={form.purchase_date} onChange={(e)=>setForm({...form,purchase_date:e.target.value})} className={sel}/></div>
                <div><Label>Payment Status</Label><select value={form.paid?"paid":"credit"} onChange={(e)=>setForm({...form,paid:e.target.value==="paid"})} className={sel}><option value="credit">On Credit (15 days)</option><option value="paid">Paid Now</option></select></div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider"><tr><th className="px-3 py-2 text-left">Product</th><th className="px-3 py-2 text-left">Godown</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-right">Amount</th><th></th></tr></thead>
                  <tbody>
                    {form.items.map((line,i)=>(
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-2 py-2"><select data-testid={`pline-product-${i}`} value={line.product_id} onChange={(e)=>{const p=products.find(x=>x.id===e.target.value);updateLine(i,{product_id:e.target.value,unit:p?.unit||"pcs",price:p?.wholesale_price||0});}} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white"><option value="">Select…</option>{products.map(p=>(<option key={p.id} value={p.id}>{p.name}</option>))}</select></td>
                        <td className="px-2 py-2"><select data-testid={`pline-godown-${i}`} value={line.godown_id} onChange={(e)=>updateLine(i,{godown_id:e.target.value})} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white"><option value="">Select…</option>{godowns.map(g=>(<option key={g.id} value={g.id}>{g.name}</option>))}</select></td>
                        <td className="px-2 py-2"><input data-testid={`pline-qty-${i}`} type="number" value={line.quantity} onChange={(e)=>updateLine(i,{quantity:e.target.value})} className="w-20 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/></td>
                        <td className="px-2 py-2"><input type="number" value={line.price} onChange={(e)=>updateLine(i,{price:e.target.value})} className="w-24 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/></td>
                        <td className="px-2 py-2 text-right font-medium text-slate-900">{inr((Number(line.quantity)||0)*(Number(line.price)||0))}</td>
                        <td className="px-2 py-2"><button onClick={()=>{if(form.items.length>1){const it=[...form.items];it.splice(i,1);setForm({...form,items:it});}}} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button data-testid="btn-add-pline" onClick={()=>setForm({...form,items:[...form.items,{...emptyLine}]})} className="w-full py-2 text-sm text-blue-600 hover:bg-blue-50 border-t border-slate-200 font-medium flex items-center justify-center gap-1"><Plus className="w-4 h-4"/>Add Item</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div><Label>Freight</Label><input type="number" value={form.freight} onChange={(e)=>setForm({...form,freight:e.target.value})} className={sel}/></div>
                <div><Label>Remarks</Label><input value={form.remarks} onChange={(e)=>setForm({...form,remarks:e.target.value})} className={sel}/></div>
              </div>

              <div className="flex justify-end">
                <div className="w-72 space-y-1 text-sm">
                  <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{inr(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Freight</span><span>{inr(form.freight)}</span></div>
                  <div className="flex justify-between text-base pt-2 border-t border-slate-200 font-semibold text-slate-900"><span>Grand Total</span><span>{inr(total)}</span></div>
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
              <button onClick={()=>setOpen(false)} className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium">Cancel</button>
              <button data-testid="save-purchase" onClick={save} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Save Bill</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Label = ({ children }) => <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{children}</div>;
const sel = "w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400";
