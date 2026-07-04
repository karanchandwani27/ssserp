import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Printer, Trash2, AlertCircle, X } from "lucide-react";
import { toast } from "sonner";
import { printBill } from "@/lib/print";

const emptyLine = { product_id: "", quantity: 1, unit: "pcs", price: 0, godown_id: "" };
const priceTierLabel = { wholesale: "Wholesale", semi: "Semi", retail: "Retail" };

export default function Sales() {
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [businessName, setBusinessName] = useState("SSS");
  const [open, setOpen] = useState(false);
  const [priceTier, setPriceTier] = useState("retail");
  const [form, setForm] = useState({
    customer_id: "", items: [{ ...emptyLine }], freight: 0, payment_mode: "Cash",
    sale_date: new Date().toISOString().slice(0, 10), remarks: "",
  });
  const [reqOpen, setReqOpen] = useState(false);
  const [reqName, setReqName] = useState("");

  const load = async () => {
    const [r, c, p, g, cfg] = await Promise.all([
      api.get("/sales"), api.get("/customers"), api.get("/products"), api.get("/godowns"), api.get("/config"),
    ]);
    setRows(r.data); setCustomers(c.data); setProducts(p.data); setGodowns(g.data);
    setBusinessName(cfg.data.business_name);
  };
  useEffect(() => { load(); }, []);

  const selectedCustomer = customers.find((c) => c.id === form.customer_id);
  const subtotal = form.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.price) || 0), 0);
  const total = subtotal + Number(form.freight || 0);

  const updateLine = (i, patch) => {
    const items = [...form.items];
    items[i] = { ...items[i], ...patch };
    setForm({ ...form, items });
  };

  const applyTierToLine = (i, tier) => {
    const line = form.items[i];
    const p = products.find((x) => x.id === line.product_id);
    if (!p) return;
    const price = tier === "wholesale" ? p.wholesale_price : tier === "semi" ? p.semi_wholesale_price : p.retail_price;
    updateLine(i, { price });
  };

  const openNew = () => {
    const mainShop = godowns.find((g) => /main\s*shop/i.test(g.name)) || godowns[0];
    setForm({
      customer_id: "", items: [{ ...emptyLine, godown_id: mainShop?.id || "" }], freight: 0, payment_mode: "Cash",
      sale_date: new Date().toISOString().slice(0, 10), remarks: "",
    });
    setPriceTier("retail");
    setOpen(true);
  };

  const addLine = () => {
    const mainShop = godowns.find((g) => /main\s*shop/i.test(g.name)) || godowns[0];
    setForm((f) => ({ ...f, items: [...f.items, { ...emptyLine, godown_id: mainShop?.id || "" }] }));
  };

  useEffect(() => {
    if (!open) return;
    const h = (e) => {
      if (e.key === "Escape") setOpen(false);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "n") { e.preventDefault(); addLine(); }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
    // eslint-disable-next-line
  }, [open, godowns]);

  const save = async () => {
    try {
      const payload = {
        ...form,
        freight: Number(form.freight) || 0,
        items: form.items
          .filter((it) => it.product_id && it.godown_id && Number(it.quantity) > 0)
          .map((it) => ({ ...it, quantity: Number(it.quantity), price: Number(it.price) })),
      };
      if (!payload.items.length) return toast.error("Add at least one line item");
      const { data } = await api.post("/sales", payload);
      toast.success("Sale saved");
      setOpen(false);
      load();
      setTimeout(() => { if (window.confirm("Print invoice now?")) printOne(data); }, 100);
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
      items: (s.items || []).map((it) => ({
        name: it.product_name, qty: it.quantity, unit: it.unit, rate: it.price, amount: it.amount,
      })),
      extra: {
        partyLabel: "Bill To",
        freight: s.freight,
        rightBox: `<div class="label">Payment</div><div class="name">${s.payment_mode}</div>`,
      },
      footerNote: s.payment_mode === "Credit"
        ? `Credit sale · Due Amount: ${inr(s.due)} · Due by: ${s.due_date}`
        : `Paid via ${s.payment_mode}. Thank you for your business!`,
    });
  };

  const submitRequest = async () => {
    if (!reqName.trim()) return;
    await api.post("/product-requests", { product_name: reqName.trim() });
    toast.success("Recorded"); setReqName(""); setReqOpen(false);
  };

  return (
    <div className="space-y-6" data-testid="sales-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900">Sales</h1>
          <p className="text-sm text-slate-500 mt-1">Multi-item invoices with instant credit tracking &amp; printing.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setReqOpen(true)} data-testid="btn-record-request"
            className="h-10 px-4 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50">
            Record Unavailable Product
          </button>
          <button data-testid="btn-add-sale" onClick={openNew}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">
            <Plus className="w-4 h-4" /> New Sale
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>{["Date","Customer","Items","Total","Mode","Due",""].map(h=>(<th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">{h}</th>))}</tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{s.sale_date}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{s.customer_name}</td>
                <td className="px-4 py-3 text-slate-700">
                  <div className="text-sm">{s.items?.length || 0} item{(s.items?.length||0)!==1?"s":""}</div>
                  <div className="text-xs text-slate-500 truncate max-w-xs">{(s.items||[]).map(i=>i.product_name).join(", ")}</div>
                </td>
                <td className="px-4 py-3 font-medium text-slate-900">{inr(s.total)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${s.payment_mode==="Credit"?"bg-amber-50 text-amber-700 border-amber-200":s.payment_mode==="Cash"?"bg-emerald-50 text-emerald-700 border-emerald-200":"bg-blue-50 text-blue-700 border-blue-200"}`}>{s.payment_mode}</span>
                </td>
                <td className="px-4 py-3">{s.due>0?<span className="text-red-600 font-medium">{inr(s.due)}</span>:<span className="text-slate-400">—</span>}</td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  <button data-testid={`btn-print-sale-${s.id}`} onClick={()=>printOne(s)} className="p-1.5 rounded-md hover:bg-blue-50 text-slate-500 hover:text-blue-600"><Printer className="w-4 h-4"/></button>
                  <button data-testid={`btn-del-sale-${s.id}`} onClick={()=>remove(s.id)} className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"><Trash2 className="w-4 h-4"/></button>
                </td>
              </tr>
            ))}
            {!rows.length && (<tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">No sales yet.</td></tr>)}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-heading text-xl font-semibold text-slate-900">New Sale Invoice</h3>
              <button onClick={()=>setOpen(false)} className="text-slate-400 hover:text-slate-600"><X className="w-5 h-5"/></button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Customer</Label>
                  <select data-testid="sale-customer" value={form.customer_id} onChange={(e)=>setForm({...form,customer_id:e.target.value})} className={sel}>
                    <option value="">Select…</option>
                    {customers.map(c=>(<option key={c.id} value={c.id}>{c.name}</option>))}
                  </select>
                </div>
                <div><Label>Date</Label><input type="date" value={form.sale_date} onChange={(e)=>setForm({...form,sale_date:e.target.value})} className={sel}/></div>
                <div><Label>Payment Mode</Label>
                  <select data-testid="sale-mode" value={form.payment_mode} onChange={(e)=>setForm({...form,payment_mode:e.target.value})} className={sel}>
                    <option>Cash</option><option>Credit</option><option>Online</option>
                  </select>
                </div>
              </div>

              {selectedCustomer && selectedCustomer.outstanding > 0 && (
                <div data-testid="outstanding-warning" className="bg-red-50 border border-red-200 text-red-800 rounded-lg p-3 flex items-start gap-2 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5"/><div><strong>{selectedCustomer.name}</strong> has outstanding balance of <strong>{inr(selectedCustomer.outstanding)}</strong>.</div>
                </div>
              )}

              <div className="flex items-center gap-2">
                <Label className="mb-0">Default Price Tier:</Label>
                {Object.keys(priceTierLabel).map(k=>(
                  <button key={k} type="button" data-testid={`price-tier-${k}`} onClick={()=>{setPriceTier(k); form.items.forEach((_,i)=>applyTierToLine(i,k));}}
                    className={`h-8 px-3 rounded-md text-xs font-medium border ${priceTier===k?"bg-blue-600 text-white border-blue-600":"bg-white text-slate-700 border-slate-200 hover:bg-slate-50"}`}>{priceTierLabel[k]}</button>
                ))}
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider">
                    <tr><th className="px-3 py-2 text-left">Product</th><th className="px-3 py-2 text-left">Godown (avail)</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-right">Amount</th><th></th></tr>
                  </thead>
                  <tbody>
                    {form.items.map((line,i)=>{
                      const prod = products.find(p=>p.id===line.product_id);
                      const avail = prod?.stock_by_godown?.[line.godown_id] ?? 0;
                      return (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="px-2 py-2">
                            <select data-testid={`line-product-${i}`} value={line.product_id} onChange={(e)=>{const p=products.find(x=>x.id===e.target.value);updateLine(i,{product_id:e.target.value,unit:p?.unit||"pcs",price:p?[p.wholesale_price,p.semi_wholesale_price,p.retail_price][priceTier==="wholesale"?0:priceTier==="semi"?1:2]:0});}} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white">
                              <option value="">Select…</option>
                              {products.map(p=>(<option key={p.id} value={p.id}>{p.name}</option>))}
                            </select>
                          </td>
                          <td className="px-2 py-2">
                            <select data-testid={`line-godown-${i}`} value={line.godown_id} onChange={(e)=>updateLine(i,{godown_id:e.target.value})} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white">
                              <option value="">Select…</option>
                              {godowns.map(g=>(<option key={g.id} value={g.id}>{g.name} ({prod?.stock_by_godown?.[g.id]??0})</option>))}
                            </select>
                          </td>
                          <td className="px-2 py-2"><input data-testid={`line-qty-${i}`} type="number" value={line.quantity} onChange={(e)=>updateLine(i,{quantity:e.target.value})} className="w-20 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/><div className="text-[10px] text-slate-400 text-right">avail: {avail}</div></td>
                          <td className="px-2 py-2"><input type="number" value={line.price} onChange={(e)=>updateLine(i,{price:e.target.value})} className="w-24 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/></td>
                          <td className="px-2 py-2 text-right font-medium text-slate-900">{inr((Number(line.quantity)||0)*(Number(line.price)||0))}</td>
                          <td className="px-2 py-2"><button onClick={()=>{if(form.items.length>1){const it=[...form.items];it.splice(i,1);setForm({...form,items:it});}}} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <button data-testid="btn-add-line" onClick={addLine} className="w-full py-2 text-sm text-blue-600 hover:bg-blue-50 border-t border-slate-200 font-medium flex items-center justify-center gap-1"><Plus className="w-4 h-4"/>Add Item <span className="text-xs text-slate-400 ml-2">(Ctrl+N)</span></button>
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
            <div className="p-6 border-t border-slate-200 flex justify-between items-center gap-2">
              <div className="text-xs text-slate-400">Shortcuts: <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 text-slate-600">Ctrl+N</kbd> add item · <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border border-slate-200 text-slate-600">Esc</kbd> close</div>
              <div className="flex gap-2">
                <button onClick={()=>setOpen(false)} className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium text-slate-700">Cancel</button>
                <button data-testid="save-sale" onClick={save} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700">Save Invoice</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {reqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-xl">
            <div className="p-6 border-b border-slate-200"><h3 className="font-heading text-xl font-semibold text-slate-900">Record Product Request</h3></div>
            <div className="p-6"><input data-testid="request-name" value={reqName} onChange={(e)=>setReqName(e.target.value)} placeholder="e.g. Amul Butter 500g" className={sel}/></div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
              <button onClick={()=>setReqOpen(false)} className="h-10 px-4 rounded-lg border border-slate-200 text-sm font-medium">Cancel</button>
              <button data-testid="save-request" onClick={submitRequest} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium">Save</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Label = ({ children, className = "" }) => (
  <div className={`text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5 ${className}`}>{children}</div>
);
const sel = "w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400";
