import { useEffect, useState } from "react";
import api, { formatApiErrorDetail } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { Shield, Save } from "lucide-react";

export default function Settings() {
  const { user, logout } = useAuth();
  const [form, setForm] = useState({ current_password: "", new_email: "", new_password: "", confirm: "", business_name: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setForm((f) => ({ ...f, new_email: user.email }));
    api.get("/config").then((r) => setForm((f) => ({ ...f, business_name: r.data.business_name })));
  }, [user]);

  const save = async () => {
    if (!form.current_password) return toast.error("Current password required");
    if (form.new_password && form.new_password !== form.confirm) return toast.error("New passwords don't match");
    setSaving(true);
    try {
      await api.post("/auth/update-credentials", {
        current_password: form.current_password,
        new_email: form.new_email || null,
        new_password: form.new_password || null,
        business_name: form.business_name || null,
      });
      toast.success("Credentials updated. Please sign in again.");
      setTimeout(() => logout(), 1500);
    } catch (e) {
      toast.error(formatApiErrorDetail(e.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl" data-testid="settings-page">
      <div>
        <h1 className="font-heading text-3xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Update owner credentials and business identity.</p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center"><Shield className="w-5 h-5 text-blue-600"/></div>
          <div><h3 className="font-heading font-semibold text-lg text-slate-900">Account & Security</h3><p className="text-xs text-slate-500">Changing credentials will sign you out.</p></div>
        </div>

        <div>
          <L>Business Name</L>
          <input data-testid="settings-business" value={form.business_name} onChange={(e)=>setForm({...form,business_name:e.target.value})} className={sel}/>
        </div>
        <div>
          <L>Login Email</L>
          <input data-testid="settings-email" type="email" value={form.new_email} onChange={(e)=>setForm({...form,new_email:e.target.value})} className={sel}/>
        </div>
        <div className="border-t border-slate-200 pt-5">
          <L>Current Password (required)</L>
          <input data-testid="settings-current-password" type="password" value={form.current_password} onChange={(e)=>setForm({...form,current_password:e.target.value})} className={sel} placeholder="Enter current password to authorize"/>
        </div>
        <div>
          <L>New Password (leave blank to keep current)</L>
          <input data-testid="settings-new-password" type="password" value={form.new_password} onChange={(e)=>setForm({...form,new_password:e.target.value})} className={sel}/>
        </div>
        <div>
          <L>Confirm New Password</L>
          <input data-testid="settings-confirm" type="password" value={form.confirm} onChange={(e)=>setForm({...form,confirm:e.target.value})} className={sel}/>
        </div>
        <div className="flex justify-end pt-2">
          <button data-testid="settings-save" disabled={saving} onClick={save} className="h-10 px-5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 inline-flex items-center gap-2 disabled:opacity-50">
            <Save className="w-4 h-4"/> {saving?"Saving…":"Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

const L = ({ children }) => <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">{children}</div>;
const sel = "w-full h-11 px-3 rounded-lg border border-slate-200 text-sm bg-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100";
