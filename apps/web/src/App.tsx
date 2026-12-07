import { useEffect, useState } from "react";
import ProductsPage from "./ProductsPage";
import PosPage from "./PosPage";
import ReportsPage from "./ReportsPage";
import CustomersPage from "./CustomersPage";
import AIInsightsPage from "./AIInsightsPage";
import LoginPage from "./LoginPage";
import { Activity, BarChart3, Bell, Boxes, ChevronDown, CircleHelp, CreditCard, LayoutDashboard, LogOut, Package, Search, Settings, ShoppingCart, Sparkles, Users } from "lucide-react";

type User = { id: string; name: string; email: string; role: string };
const links = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Point of sale", icon: ShoppingCart },
  { label: "Inventory", icon: Boxes },
  { label: "Products", icon: Package },
  { label: "Customers", icon: Users },
  { label: "Sales & reports", icon: BarChart3 },
  { label: "AI insights", icon: Sparkles },
];

export default function App() {
  const [api, setApi] = useState("checking");
  const [page, setPage] = useState("Overview");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    fetch("/api/health").then((r) => {
      if (!r.ok) throw new Error("offline");
      return r.json();
    }).then(() => setApi("online")).catch(() => setApi("offline"));
    fetch("/api/auth/me", { credentials: "include" })
      .then(async (r) => {
        if (!r.ok) return null;
        const body = await r.json();
        return body.user as User;
      })
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setAuthReady(true));
  }, []);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    setUser(null);
    setPage("Overview");
  }

  if (!authReady) return <div className="auth-loading">Loading your secure BizNexa workspace…</div>;
  if (!user) return <LoginPage onLogin={setUser} />;

  const canSeeReports = ["OWNER", "ADMIN", "MANAGER"].includes(user.role);
  const canManageBusiness = ["OWNER", "ADMIN"].includes(user.role);
  const visibleLinks = links.filter((item) => {
    if (!canManageBusiness && ["Inventory", "Products", "Customers"].includes(item.label)) return false;
    if (item.label === "Sales & reports" || item.label === "AI insights") return canSeeReports;
    return true;
  });

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">B</span><span>biz<span>nexa</span><small>BUSINESS OS</small></span></div>
      <div className="business"><span className="business-avatar">N</span><span><b>My Business</b><small>Single location</small></span><ChevronDown size={15}/></div>
      <p className="nav-label">WORKSPACE</p>
      <nav>{visibleLinks.map(({label,icon:Icon}) => <button key={label} className={page===label?"nav-item active":"nav-item"} onClick={()=>setPage(label)}><Icon size={18}/>{label}</button>)}</nav>
      <div className="side-bottom">
        <button className="nav-item"><Settings size={18}/>Settings</button>
        <button className="nav-item"><CircleHelp size={18}/>Help centre</button>
        <div className="user"><div className="user-avatar">{user.name.slice(0,2).toUpperCase()}</div><span><b>{user.name}</b><small>{user.role.toLowerCase()}</small></span><button className="logout-button" onClick={()=>void logout()} aria-label="Sign out" title="Sign out"><LogOut size={16}/></button></div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div>Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><span className="api"><i className={api==="online"?"good":""}/>{api==="checking"?"Checking API":api==="online"?"API connected":"API offline"}</span><button aria-label="Search"><Search size={18}/></button><button aria-label="Notifications"><Bell size={18}/></button><div className="user-avatar">{user.name.slice(0,2).toUpperCase()}</div></div></header>
      <section className="content">
        {page === "Products" || page === "Inventory" ? <ProductsPage /> :
         page === "Point of sale" ? <PosPage /> :
         page === "Sales & reports" && canSeeReports ? <ReportsPage /> :
         page === "AI insights" && canSeeReports ? <AIInsightsPage /> :
         page === "Customers" ? <CustomersPage /> :
         <>
          <div className="welcome"><div><p className="eyebrow">YOUR BUSINESS AT A GLANCE</p><h1>Welcome back, {user.name.split(" ")[0]} <span>✦</span></h1><p className="muted">A clearer view of your business starts here.</p></div><button className="primary" onClick={()=>setPage("Point of sale")}><CreditCard size={17}/> New sale</button></div>
          <div className="notice"><Activity size={18}/><p><b>Your BizNexa workspace is ready.</b> Add your products, then use Point of sale to record your first transaction.</p><span>Getting started</span></div>
          <div className="section-title"><div><h2>Business overview</h2><p>Performance snapshot · Your business</p></div></div>
          <div className="stats">
            <article><div className="stat-head">Total sales <span className="stat-icon purple"><CreditCard size={18}/></span></div><strong>—</strong><small>Open Sales & reports for live figures</small></article>
            <article><div className="stat-head">Orders <span className="stat-icon blue"><ShoppingCart size={18}/></span></div><strong>—</strong><small>Transactions are tracked automatically</small></article>
            <article><div className="stat-head">Products <span className="stat-icon orange"><Package size={18}/></span></div><strong>—</strong><small>Manage your product catalogue</small></article>
            <article><div className="stat-head">Customers <span className="stat-icon green"><Users size={18}/></span></div><strong>—</strong><small>Customer module is being built</small></article>
          </div>
          <div className="panels">
            <section className="panel"><div className="panel-title"><div><h3>Sales performance</h3><p>Revenue across your business</p></div><span>LIVE REPORTS</span></div><div className="chart-empty"><div><BarChart3 size={26}/><b>Ready for your first sale</b><p>Complete a transaction to start building your sales history.</p></div></div></section>
            <section className="panel"><div className="panel-title"><div><h3>Quick actions</h3><p>Common tasks, one click away</p></div></div><div className="actions">
              <button onClick={()=>setPage("Point of sale")}><span className="action-icon purple"><ShoppingCart size={17}/></span><span><b>Create a sale</b><small>Open point of sale</small></span><em>→</em></button>
              <button onClick={()=>setPage("Products")}><span className="action-icon orange"><Package size={17}/></span><span><b>Add a product</b><small>Build your catalogue</small></span><em>→</em></button>
              <button onClick={()=>setPage("Customers")}><span className="action-icon green"><Users size={17}/></span><span><b>Add a customer</b><small>Grow your customer list</small></span><em>→</em></button>
            </div></section>
          </div>
          <footer>BizNexa <span>·</span> Business management, made clearer.</footer>
         </>}
      </section>
    </main>
  </div>;
}
