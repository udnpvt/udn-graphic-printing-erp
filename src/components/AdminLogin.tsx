import React, { useState } from "react";
import { KeyRound, ShieldAlert, CheckCircle, Mail } from "lucide-react";
import { AppLanguage } from "../types";
import { translations } from "../translations";

interface AdminLoginProps {
  language: AppLanguage;
  onLogin: (email: string, password: string) => Promise<boolean>;
}

export default function AdminLogin({ language, onLogin }: AdminLoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const t = translations[language];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) { setError(t.requiredFields); return; }
    setLoading(true); setError("");
    try {
      const isOk = await onLogin(email.trim(), password);
      if (isOk) setSuccess(true); else setError(t.authError);
    } catch { setError(t.authError); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-zinc-950 flex flex-col items-center justify-center relative px-4 overflow-hidden">
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full filter blur-[120px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full filter blur-[120px] pointer-events-none" />
      <div className="w-full max-w-md bg-zinc-900/60 backdrop-blur-xl border border-zinc-800/80 rounded-3xl p-8 relative shadow-2xl shadow-black/60">
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-500/20"><KeyRound className="w-8 h-8 text-white" /></div>
          <h2 className="text-2xl font-display font-semibold tracking-tight text-white">UDN Graphic & Printing</h2>
          <p className="text-zinc-500 text-xs font-sans mt-1">Supabase Cloud Login</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2 font-display uppercase tracking-wider">Email</label>
            <div className="relative"><Mail className="absolute left-4 top-3.5 w-4 h-4 text-zinc-600" /><input type="email" value={email} onChange={(e)=>{setEmail(e.target.value);setError("");}} placeholder="your@email.com" className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-11 pr-4 py-3 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all" /></div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-2 font-display uppercase tracking-wider">Password</label>
            <input type="password" placeholder="••••••••" value={password} onChange={(e)=>{setPassword(e.target.value);setError("");}} className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-white placeholder-zinc-700 focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono" />
          </div>
          {error && <div className="flex items-center space-x-2 text-red-400 bg-red-950/20 border border-red-900/40 px-4 py-3 rounded-xl text-xs"><ShieldAlert className="w-4 h-4 shrink-0" /><span>{error}</span></div>}
          {success && <div className="flex items-center space-x-2 text-green-400 bg-green-950/20 border border-green-900/40 px-4 py-3 rounded-xl text-xs"><CheckCircle className="w-4 h-4 shrink-0" /><span>Cloud access granted. Loading ERP data...</span></div>}
          <button type="submit" disabled={loading || success} className="w-full bg-blue-600 hover:bg-blue-500 text-white font-medium text-sm py-3 px-4 rounded-xl transition-all shadow-lg shadow-blue-600/10 focus:outline-none disabled:opacity-50">{loading ? "Connecting..." : "Login to Cloud ERP"}</button>
        </form>
      </div>
    </div>
  );
}
