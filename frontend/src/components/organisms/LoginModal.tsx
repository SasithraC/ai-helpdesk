import React, { useState } from "react";
import { Lock, Mail, Key, CheckCircle, AlertCircle, X, ShieldCheck } from "lucide-react";
import { Button } from "../atoms/Button";
import { Input } from "../atoms/Input";
import { Card } from "../atoms/Card";
import { loginWithCredentials, LoginResponse } from "@/services/auth_service";

export interface LoginModalProps {
  isOpen: boolean;
  onClose?: () => void; // no onClose = login is required, the popup can't be closed
  onSuccess: (user: LoginResponse) => void;
}

// All seeded demo users (backend/modules/auth/seed.py). Password for all: Password123!
const QUICK_EMPLOYEES = [
  { name: "Ravi Kumar", email: "it.support@company.com", dept: "IT Service Desk", status: "IT AGENT" },
  { name: "Kavitha Murugan", email: "kavitha.m@company.com", dept: "Payments Engineering", status: "EMPLOYEE" },
  { name: "Rahul Sharma", email: "rahul.sharma@company.com", dept: "DevOps & Cloud", status: "EMPLOYEE" },
  { name: "Sarah Jenkins", email: "sarah.jenkins@company.com", dept: "Product Management", status: "EMPLOYEE" },
  { name: "Aravind Kumar", email: "aravind.kumar@company.com", dept: "Frontend Engineering", status: "EMPLOYEE" },
  { name: "Elena Rostova", email: "elena.rostova@company.com", dept: "Data Science", status: "EMPLOYEE" },
  { name: "David Ross", email: "david.ross@company.com", dept: "Product Management", status: "EMPLOYEE" },
  { name: "Priya Nair", email: "priya.nair@company.com", dept: "People & HR", status: "EMPLOYEE" },
  { name: "Michael Chen", email: "michael.chen@company.com", dept: "Security Operations", status: "EMPLOYEE" },
  { name: "Anita Desai", email: "anita.desai@company.com", dept: "Infrastructure VP", status: "EMPLOYEE" },
  { name: "Alex Vance", email: "alex.vance@company.com", dept: "QA Automation", status: "SUSPENDED" },
];

export const LoginModal: React.FC<LoginModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [email, setEmail] = useState("kavitha.m@company.com");
  const [password, setPassword] = useState("Password123!");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const res = await loginWithCredentials(email, password);
      onSuccess(res);
      onClose?.();
    } catch (err: any) {
      setError(err.message || "Invalid credentials");
    } finally {
      setLoading(false);
    }
  };

  const selectEmployee = (empEmail: string) => {
    setEmail(empEmail);
    setPassword("Password123!");
    setError(null);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-950 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-indigo-950 border border-indigo-800 text-indigo-400 rounded-lg">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">Login</h3>
              <p className="text-[11px] text-slate-400">Sign in with your company email</p>
            </div>
          </div>
          {onClose && (
            <Button variant="ghost" size="sm" onClick={onClose} className="p-1">
              <X className="w-5 h-5 text-slate-400" />
            </Button>
          )}
        </div>

        {/* Body */}
        <form onSubmit={handleLogin} className="p-6 space-y-4">
          <div>
            <label className="text-xs text-slate-300 font-medium mb-1 block">Corporate Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              leftIcon={<Mail className="w-4 h-4" />}
              required
            />
          </div>

          <div>
            <label className="text-xs text-slate-300 font-medium mb-1 block">Password</label>
            <Input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              leftIcon={<Key className="w-4 h-4" />}
              required
            />
          </div>

          {error && (
            <div className="p-2.5 bg-rose-950/50 border border-rose-800/60 rounded-lg text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <Button type="submit" variant="primary" size="md" isLoading={loading} className="w-full">
            <ShieldCheck className="w-4 h-4 mr-1.5" />
            <span>Login</span>
          </Button>

          {/* Quick Select demo employees - for the demo only, remove this block for a real deployment */}
          <div className="pt-3 border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400 font-mono block mb-2">
              Quick Select Seeded Employee Profile:
            </span>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1 custom-scrollbar">
              {QUICK_EMPLOYEES.map((emp) => (
                <button
                  type="button"
                  key={emp.email}
                  onClick={() => selectEmployee(emp.email)}
                  className={`w-full text-left p-2 rounded-lg border text-xs flex items-center justify-between transition-all ${
                    email === emp.email
                      ? "bg-indigo-950/40 border-indigo-500/80 text-white"
                      : "bg-slate-950/40 border-slate-800/80 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <div>
                    <span className="font-semibold block">{emp.name}</span>
                    <span className="text-[10px] text-slate-500 font-mono">{emp.email}</span>
                  </div>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${
                      emp.status === "IT AGENT"
                        ? "bg-indigo-950 text-indigo-300 border border-indigo-800"
                        : emp.status === "SUSPENDED"
                        ? "bg-rose-950 text-rose-300 border border-rose-800"
                        : "bg-emerald-950 text-emerald-300 border border-emerald-800"
                    }`}
                  >
                    {emp.status}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
