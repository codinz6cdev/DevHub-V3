import React from "react";
import ReactDOM from "react-dom/client";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { Login, Signup } from "./pages/AuthPages";
import Dashboard from "./pages/Dashboard";
import OrgPage from "./pages/OrgPage";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";
import AuthCallback from "./pages/AuthCallback";
import { configured } from "./lib/supabase";
import "./index.css";

function Protected({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8 text-slate-400">Loading…</p>;
  return user ? children : <Navigate to="/login" replace />;
}

// Android: the verification page opens devhub://auth?... which brings the user into the app
if (Capacitor.isNativePlatform()) {
  const go = (url?: string) => { if (url?.startsWith("devhub://")) window.location.hash = "#/auth?" + (url.split("?")[1] ?? ""); };
  CapApp.addListener("appUrlOpen", (e) => go(e.url));
  CapApp.getLaunchUrl().then((r) => go(r?.url));
}

function Setup() {
  return (
    <main className="max-w-md mx-auto p-6 space-y-3">
      <h1 className="text-xl font-semibold text-white">Connect your database</h1>
      <p className="text-slate-400">This build has no Supabase settings. Add the repository variables SUPABASE_URL and SUPABASE_ANON_KEY and build again (see the README).</p>
    </main>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  !configured ? <Setup /> :
  <React.StrictMode>
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/auth" element={<AuthCallback />} />
          <Route path="/" element={<Protected><Dashboard /></Protected>} />
          <Route path="/org/:orgId" element={<Protected><OrgPage /></Protected>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  </React.StrictMode>
);
