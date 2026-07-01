import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { formatApiErrorDetail } from "@/lib/api";
import { Loader2 } from "lucide-react";

export default function Login() {
  const { login, user } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("owner@sss.com");
  const [password, setPassword] = useState("owner123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) nav("/", { replace: true });
  }, [user, nav]);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await login(email, password);
      nav("/", { replace: true });
    } catch (e) {
      setError(formatApiErrorDetail(e.response?.data?.detail) || e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white font-heading font-bold text-2xl flex items-center justify-center shadow-sm">
            S
          </div>
          <h1 className="font-heading text-3xl font-semibold text-slate-900 mt-4">SSS</h1>
          <p className="text-sm text-slate-500 mt-1">Trading Business Management</p>
        </div>
        <form
          onSubmit={submit}
          className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm"
          data-testid="login-form"
        >
          <h2 className="font-heading text-xl font-semibold text-slate-900">Owner Login</h2>
          <p className="text-sm text-slate-500 mt-1">Sign in to manage your business.</p>

          <label className="block mt-6 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Email
          </label>
          <input
            data-testid="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-2 w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
            required
          />

          <label className="block mt-4 text-xs font-semibold uppercase tracking-wider text-slate-500">
            Password
          </label>
          <input
            data-testid="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-2 w-full h-11 px-3 rounded-lg border border-slate-200 bg-white text-sm focus:border-blue-400 focus:ring-2 focus:ring-blue-100 outline-none"
            required
          />

          {error && (
            <div
              data-testid="login-error"
              className="mt-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2"
            >
              {error}
            </div>
          )}

          <button
            data-testid="login-submit"
            disabled={loading}
            className="mt-6 w-full h-11 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium flex items-center justify-center transition-colors"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Sign in"}
          </button>
          <p className="text-xs text-slate-400 mt-6 text-center">
            Demo credentials pre-filled. Change via environment.
          </p>
        </form>
      </div>
    </div>
  );
}
