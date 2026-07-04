import { Outlet } from "react-router-dom";
import Sidebar from "@/components/Sidebar";
import Topbar from "@/components/Topbar";
import { useEffect, useState } from "react";
import api from "@/lib/api";

export default function Layout() {
  const [businessName, setBusinessName] = useState("SSS");
  useEffect(() => {
    api.get("/config").then((r) => setBusinessName(r.data.business_name)).catch((e) => console.error("Failed to load config:", e));
  }, []);
  return (
    <div className="flex min-h-screen bg-slate-50">
      <Sidebar businessName={businessName} />
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar businessName={businessName} />
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
