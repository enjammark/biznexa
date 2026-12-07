import { useEffect, useState } from "react";
import ProductsPage from "./ProductsPage";
import { Activity, BarChart3, Bell, Boxes, ChevronDown, CircleHelp, CreditCard, LayoutDashboard, Package, Search, Settings, ShoppingCart, Users } from "lucide-react";

const links = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Point of sale", icon: ShoppingCart },
  { label: "Inventory", icon: Boxes },
  { label: "Products", icon: Package },
  { label: "Customers", icon: Users },
  { label: "Sales & reports", icon: BarChart3 },
];
type Health = { status: string };

export default function App() {
  const [api, setApi] = useState("checking");
  const [page, setPage] = useState("Overview");

  useEffect(() => {
    fetch("/api/health").then((r) => {
      if (!r.ok) throw new Error("offline");
      return r.json() as Promise<Health>;
    }).then((d) => setApi(d.status === "ok" ? "online" : "offline")).catch(() => setApi("offline"));
  }, []);

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">B</span><span>biz<span>nexa</span><small>BUSINESS OS</small></span></div>
      <div className="business"><span className="business-avatar">N</span><span><b>My Business</b><small>Single location</small></span><ChevronDown size={15}/></div>
      <p className="nav-label">WORKSPACE</p>
      <nav>{links.map(({label,icon:Icon}) => <button key={label} className={page===label?"nav-item active":"nav-item"} onClick={()=>setPage(label)}><Icon size={18}/>{label}</button>)}</nav>
      <div className="side-bottom"><button className="nav-item"><Settings size={18}/>Settings</button><button className="nav-item"><CircleHelp size={18}/>Help centre</button><div className="user"><div className="user-avatar">ME</div><span><b>Business owner</b><small>Owner account</small></span></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div>Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><span className="api"><i className={api==="online"?"good":""}/>{api==="checking"?"Checking API":api==="online"?"API connected":"API offline"}</span><button aria-label="Search"><Search size={18}/></button><button aria-label="Notifications"><Bell size={18}/></button><div className="user-avatar">ME</div></div></header>
      <section className="content">
        {page === "Products" ? <ProductsPage /> : <>
        <div className="welcome"><div><p className="eyebrow">YOUR BUSINESS AT A GLANCE</p><h1>Good afternoon <span>✦</span></h1><p className="muted">A clearer view of your business starts here.</p></div><button className="primary" onClick={()=>setPage("Point of sale")}><CreditCard size={17}/> New sale</button></div>
        <div className="notice"><Activity size={18}/><p><b>Welcome to BizNexa.</b> The application foundation is in place. Connect a dedicated PostgreSQL database to activate live business data.</p><span>Getting started</span></div>
        <div className="section-title"><div><h2>Business overview</h2><p>Performance snapshot · Last 30 days</p></div><button className="period">Last 30 days <ChevronDown size={14}/></button></div>
        <div className="stats">
          <article><div className="stat-head">Total sales <span className="stat-icon purple"><CreditCard size={18}/></span></div><strong>BD 0.000</strong><small>No transactions yet</small></article>
          <article><div className="stat-head">Orders <span className="stat-icon blue"><ShoppingCart size={18}/></span></div><strong>0</strong><small>No orders yet</small></article>
          <article><div className="stat-head">Products <span className="stat-icon orange"><Package size={18}/></span></div><strong>0</strong><small>Catalogue is empty</small></article>
          <article><div className="stat-head">Customers <span className="stat-icon green"><Users size={18}/></span></div><strong>0</strong><small>No customers yet</small></article>
        </div>
        <div className="panels">
          <section className="panel"><div className="panel-title"><div><h3>Sales performance</h3><p>Revenue across your selected period</p></div><span>COMING SOON</span></div><div className="chart-empty"><div><BarChart3 size={26}/><b>Your sales story starts here</b><p>Complete your first sale to see performance insights.</p></div></div></section>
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
