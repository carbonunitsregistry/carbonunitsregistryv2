import "@/App.css";
import { BrowserRouter, Routes, Route, Link, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { Leaf, Building2, Wallet, Send, History, LayoutDashboard, Plus } from "lucide-react";
import Dashboard from "@/pages/Dashboard";
import Companies from "@/pages/Companies";
import Accounts from "@/pages/Accounts";
import Issuance from "@/pages/Issuance";
import Transfers from "@/pages/Transfers";
import Transactions from "@/pages/Transactions";

const navItems = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/companies", label: "Companies", icon: Building2 },
  { path: "/accounts", label: "Accounts", icon: Wallet },
  { path: "/issuance", label: "Issuance", icon: Plus },
  { path: "/transfers", label: "Transfers", icon: Send },
  { path: "/transactions", label: "Transactions", icon: History },
];

const Sidebar = () => {
  const location = useLocation();
  
  return (
    <aside className="sidebar" data-testid="sidebar">
      <div className="sidebar-header">
        <Leaf className="sidebar-logo" />
        <span className="sidebar-title">Carbon Registry</span>
      </div>
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`nav-item ${isActive ? 'active' : ''}`}
              data-testid={`nav-${item.label.toLowerCase()}`}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
};

function App() {
  return (
    <div className="app-container">
      <BrowserRouter>
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/companies" element={<Companies />} />
            <Route path="/accounts" element={<Accounts />} />
            <Route path="/issuance" element={<Issuance />} />
            <Route path="/transfers" element={<Transfers />} />
            <Route path="/transactions" element={<Transactions />} />
          </Routes>
        </main>
      </BrowserRouter>
      <Toaster position="top-right" richColors />
    </div>
  );
}

export default App;
