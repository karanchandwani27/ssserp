import { useEffect, useState } from "react";
import api, { inr, formatApiErrorDetail } from "@/lib/api";
import { Plus, Trash2, X, ArrowRight, Printer } from "lucide-react";
import { toast } from "sonner";
import { printBill } from "@/lib/print";

const emptyLine = { product_id: "", quantity: 1, unit: "pcs", price: 0, godown_id: "" };

export default function Orders() {
  const [rows, setRows] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [godowns, setGodowns] = useState([]);
  const [businessName, setBusinessName] = useState("SSS");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    customer_id: "", items: [{ ...emptyLine }], freight: 0,
    order_date: new Date().toISOString().slice(0, 10), expected_delivery: "", remarks: "",
  });

  const load = async () => {
    const [r, c, p, g, cfg] = await Promise.all([
      api.get("/orders"), api.get("/customers"), api.get("/products"), api.get("/godowns"), api.get("/config"),
    ]);
    setRows(r.data); setCustomers(c.data); setProducts(p.data); setGodowns(g.data);
    setBusinessName(cfg.data.business_name);
  };
  useEffect(() => { load(); }, []);

  const subtotal = form.items.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.price) || 0), 0);
  const total = subtotal + Number(form.freight || 0);
  const updateLine = (i, patch) => { const items=[...form.items]; items[i]={...items[i],...patch}; setForm({...form,items}); };

  const openNew = () => {
    setForm({ customer_id: "", items: [{ ...emptyLine }], freight: 0, order_date: new Date().toISOString().slice(0,10), expected_delivery: "", remarks: "" });
    setOpen(true);
  };

  const save = async () => {
    try {
      const payload = {
        ...form, freight: Number(form.freight) || 0,
        items: form.items.filter(it=>it.product_id&&it.godown_id&&Number(it.quantity)>0).map(it=>({...it,quantity:Number(it.quantity),price:Number(it.price)})),
      };
      if (!payload.items.length) return toast.error("Add at least one line item");
      await api.post("/orders", payload);
      toast.success("Order saved");
      setOpen(false); load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const convert = async (o) => {
    const mode = prompt("Convert to Sale — Payment Mode? Type: Cash / Credit / Online", "Credit");
    if (!mode) return;
    if (!["Cash","Credit","Online"].includes(mode)) return toast.error("Invalid mode");
    try {
      await api.post(`/orders/${o.id}/convert`, { payment_mode: mode });
      toast.success("Order converted to Sale");
      load();
    } catch (e) { toast.error(formatApiErrorDetail(e.response?.data?.detail)); }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this order?")) return;
    await api.delete(`/orders/${id}`); toast.success("Deleted"); load();
  };

  const printOne = (o) => {
    const cust = customers.find(c=>c.id===o.customer_id);
    printBill({
      title: "SALES ORDER", businessName,
      docNo: `SO-${o.id.slice(0,8).toUpperCase()}`, date: o.order_date,
      party: o.customer_name, address: cust?.address||"",
      items: (o.items||[]).map(it=>({name:it.product_name,qty:it.quantity,unit:it.unit,rate:it.price,amount:it.amount})),
      extra: { partyLabel:"Customer", freight:o.freight, rightBox:`<div class="label">Expected Delivery</div><div class="name">${o.expected_delivery||"—"}</div>` },
      footerNote: `Status: ${o.status}. This is a sales order — not a tax invoice.`,
    });
  };

  return (
    <div className="space-y-6" data-testid="orders-page">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div><h1 className="font-heading text-3xl font-semibold text-slate-900">Orders</h1><p className="text-sm text-slate-500 mt-1">Take orders now, convert to sales invoice when dispatched.</p></div>
        <button data-testid="btn-add-order" onClick={openNew} className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"><Plus className="w-4 h-4"/>New Order</button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600"><tr>{["Date","Customer","Items","Total","Expected","Status",""].map(h=>(<th key={h} className="px-4 py-3 text-left font-semibold text-xs uppercase tracking-wider">{h}</th>))}</tr></thead>
          <tbody>
            {rows.map((o)=>(
              <tr key={o.id} className="border-t border-slate-100 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-600">{o.order_date}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{o.customer_name}</td>
                <td className="px-4 py-3 text-slate-700"><div>{o.items?.length||0} items</div><div className="text-xs text-slate-500 truncate max-w-xs">{(o.items||[]).map(i=>i.product_name).join(", ")}</div></td>
                <td className="px-4 py-3 font-medium">{inr(o.total)}</td>
                <td className="px-4 py-3 text-slate-600">{o.expected_delivery||"—"}</td>
                <td className="px-4 py-3"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold border ${o.status==="Converted"?"bg-emerald-50 text-emerald-700 border-emerald-200":"bg-blue-50 text-blue-700 border-blue-200"}`}>{o.status}</span></td>
                <td className="px-4 py-3 text-right whitespace-nowrap">
                  {o.status!=="Converted" && (<button data-testid={`btn-convert-${o.id}`} onClick={()=>convert(o)} title="Convert to Sale" className="p-1.5 rounded-md hover:bg-emerald-50 text-slate-500 hover:text-emerald-700"><ArrowRight className="w-4 h-4"/></button>)}
                  <button data-testid={`btn-print-order-${o.id}`} onClick={()=>printOne(o)} className="p-1.5 rounded-md hover:bg-blue-50 text-slate-500 hover:text-blue-600 ml-1"><Printer className="w-4 h-4"/></button>
                  <button onClick={()=>remove(o.id)} className="p-1.5 rounded-md hover:bg-red-50 text-slate-500 hover:text-red-600 ml-1"><Trash2 className="w-4 h-4"/></button>
                </td>
              </tr>
            ))}
            {!rows.length && (<tr><td colSpan={7} className="text-center py-12 text-slate-400 text-sm">No orders yet.</td></tr>)}
          </tbody>
        </table>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl shadow-xl max-h-[92vh] flex flex-col">
            <div className="p-6 border-b border-slate-200 flex justify-between"><h3 className="font-heading text-xl font-semibold">New Sales Order</h3><button onClick={()=>setOpen(false)}><X className="w-5 h-5 text-slate-400"/></button></div>
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-3 gap-4">
                <div><Label>Customer</Label><select data-testid="order-customer" value={form.customer_id} onChange={(e)=>setForm({...form,customer_id:e.target.value})} className={sel}><option value="">Select…</option>{customers.map(c=>(<option key={c.id} value={c.id}>{c.name}</option>))}</select></div>
                <div><Label>Order Date</Label><input type="date" value={form.order_date} onChange={(e)=>setForm({...form,order_date:e.target.value})} className={sel}/></div>
                <div><Label>Expected Delivery</Label><input type="date" value={form.expected_delivery} onChange={(e)=>setForm({...form,expected_delivery:e.target.value})} className={sel}/></div>
              </div>

              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-slate-600 text-xs uppercase"><tr><th className="px-3 py-2 text-left">Product</th><th className="px-3 py-2 text-left">Godown</th><th className="px-3 py-2 text-right">Qty</th><th className="px-3 py-2 text-right">Rate</th><th className="px-3 py-2 text-right">Amount</th><th></th></tr></thead>
                  <tbody>
                    {form.items.map((line,i)=>(
                      <tr key={i} className="border-t border-slate-100">
                        <td className="px-2 py-2"><select value={line.product_id} onChange={(e)=>{const p=products.find(x=>x.id===e.target.value);updateLine(i,{product_id:e.target.value,unit:p?.unit||"pcs",price:p?.retail_price||0});}} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white"><option value="">Select…</option>{products.map(p=>(<option key={p.id} value={p.id}>{p.name}</option>))}</select></td>
                        <td className="px-2 py-2"><select value={line.godown_id} onChange={(e)=>updateLine(i,{godown_id:e.target.value})} className="w-full h-9 px-2 rounded-md border border-slate-200 text-sm bg-white"><option value="">Select…</option>{godowns.map(g=>(<option key={g.id} value={g.id}>{g.name}</option>))}</select></td>
                        <td className="px-2 py-2"><input type="number" value={line.quantity} onChange={(e)=>updateLine(i,{quantity:e.target.value})} className="w-20 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/></td>
                        <td className="px-2 py-2"><input type="number" value={line.price} onChange={(e)=>updateLine(i,{price:e.target.value})} className="w-24 h-9 px-2 rounded-md border border-slate-200 text-sm text-right"/></td>
                        <td className="px-2 py-2 text-right font-medium">{inr((Number(line.quantity)||0)*(Number(line.price)||0))}</td>
                        <td className="px-2 py-2"><button onClick={()=>{if(form.items.length>1){const it=[...form.items];it.splice(i,1);setForm({...form,items:it});}}} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-4 h-4"/></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button onClick={()=>setForm({...form,items:[...form.items,{...emptyLine}]})} className="w-full py-2 text-sm text-blue-600 hover:bg-blue-50 border-t border-slate-200 font-medium flex items-center justify-center gap-1"><Plus className="w-4 h-4"/>Add Item</button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div><Label>Freight</Label><input type="number" value={form.freight} onChange={(e)=>setForm({...form,freight:e.target.value})} className={sel}/></div>
                <div><Label>Remarks</Label><input value={form.remarks} onChange={(e)=>setForm({...form,remarks:e.target.value})} className={sel}/></div>
              </div>

              <div className="flex justify-end">
                <div className="w-72 text-sm space-y-1">
                  <div className="flex justify-between"><span className="text-slate-500">Subtotal</span><span>{inr(subtotal)}</span></div>
                  <div className="flex justify-between"><span className="text-slate-500">Freight</span><span>{inr(form.freight)}</span></div>
                  <div className="flex justify-between font-semibold pt-2 border-t border-slate-200"><span>Total</span><span>{inr(total)}</span></div>
                </div>
              </div>
            </div>
            <div className="p-6 border-t border-slate-200 flex justify-end gap-2">
              <button onClick={()=>setOpen(false)} className="h-10 px-4 rounded-lg border border-slate-200 text-sm">Cancel</button>
              <button data-testid="save-order" onClick={save} className="h-10 px-4 rounded-lg bg-blue-600 text-white text-sm font-medium">Save Order</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const Label = ({ children }) => <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{children}</div>;
const sel = "w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400";
