import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X } from "lucide-react";
import api from "@/lib/api";

export default function Topbar({ businessName = "SSS" }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(false);
  const boxRef = useRef();
  const navigate = useNavigate();

  useEffect(() => {
    if (!q.trim()) {
      setResults(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const { data } = await api.get(`/search?q=${encodeURIComponent(q)}`);
        setResults(data);
        setOpen(true);
      } catch (e) {
        console.error("Search failed:", e);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const goto = (path) => {
    setOpen(false);
    setQ("");
    navigate(path);
  };

  const Group = ({ title, items, path, render }) =>
    items?.length ? (
      <div className="py-2">
        <div className="px-3 pb-1 text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
          {title}
        </div>
        {items.map((it, i) => (
          <button
            key={i}
            data-testid={`search-result-${title.toLowerCase()}-${i}`}
            onClick={() => goto(path)}
            className="w-full text-left px-3 py-1.5 hover:bg-slate-50 text-sm text-slate-700"
          >
            {render(it)}
          </button>
        ))}
      </div>
    ) : null;

  return (
    <header
      data-testid="topbar"
      className="sticky top-0 z-40 bg-white/80 backdrop-blur-md border-b border-slate-200"
    >
      <div className="flex items-center justify-between px-4 md:px-6 h-16">
        <div className="md:hidden font-heading font-semibold text-lg text-slate-900">
          {businessName}
        </div>
        <div className="hidden md:block font-heading font-semibold text-xl text-slate-900">
          <span data-testid="business-name">{businessName}</span>
          <span className="text-slate-400 font-normal text-sm ml-3">
            Trading Business Management
          </span>
        </div>
        <div className="relative w-full max-w-md ml-4" ref={boxRef}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            data-testid="global-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onFocus={() => q && setOpen(true)}
            placeholder="Search products, customers, suppliers..."
            className="w-full h-10 pl-9 pr-9 rounded-lg border border-slate-200 bg-slate-50 text-sm focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none transition"
          />
          {q && (
            <button
              onClick={() => setQ("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          {open && results && (
            <div className="absolute mt-2 left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-lg max-h-96 overflow-y-auto">
              <Group
                title="Products"
                items={results.products}
                path="/inventory"
                render={(p) => (
                  <span>
                    {p.name} <span className="text-slate-400">· {p.category}</span>
                  </span>
                )}
              />
              <Group
                title="Customers"
                items={results.customers}
                path="/customers"
                render={(c) => <span>{c.name} <span className="text-slate-400">· {c.phone}</span></span>}
              />
              <Group
                title="Suppliers"
                items={results.suppliers}
                path="/suppliers"
                render={(s) => <span>{s.name} <span className="text-slate-400">· {s.phone}</span></span>}
              />
              <Group
                title="Employees"
                items={results.employees}
                path="/employees"
                render={(e) => <span>{e.name}</span>}
              />
              <Group
                title="Godowns"
                items={results.godowns}
                path="/godowns"
                render={(g) => <span>{g.name} <span className="text-slate-400">· {g.location}</span></span>}
              />
              <Group
                title="Purchases"
                items={results.purchases}
                path="/purchases"
                render={(p) => (
                  <span>
                    {p.supplier_name} <span className="text-slate-400">· {p.product_name}</span>
                  </span>
                )}
              />
              <Group
                title="Sales"
                items={results.sales}
                path="/sales"
                render={(s) => (
                  <span>
                    {s.customer_name} <span className="text-slate-400">· {s.product_name}</span>
                  </span>
                )}
              />
              {Object.values(results).every((arr) => !arr.length) && (
                <div className="p-4 text-sm text-slate-500">No results</div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
