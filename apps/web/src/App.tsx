import { useEffect, useState } from "react";
import ProductsPage from "./ProductsPage";
import InventoryPage from "./InventoryPage";
import PosPage from "./PosPage";
import ReportsPage from "./ReportsPage";
import CustomersPage from "./CustomersPage";
import AIInsightsPage from "./AIInsightsPage";
import PurchasingPage from "./PurchasingPage";
import OperationsPage from "./OperationsPage";
import InvoicesPage from "./InvoicesPage";
import SupportPage from "./SupportPage";
import FinancePage from "./FinancePage";
import WarehousePage from "./WarehousePage";
import ExtensionsPage from "./ExtensionsPage";
import LoginPage from "./LoginPage";
import { useLanguage } from "./i18n";
import { Activity, BarChart3, Bell, Boxes, Truck, Wallet, ClipboardCheck, ChevronDown, CircleHelp, CreditCard, FileText, LayoutDashboard, LogOut, Package, Search, Settings, ShoppingCart, Sparkles, Users, Headset, Puzzle } from "lucide-react";

type User = { id: string; name: string; email: string; role: string };
type DashboardSummary = {
  revenue: string;
  orders: number;
  products: number;
  customers: number;
  lowStock: number;
  currency: string;
  chart: { label: string; revenue: string; orders: number }[];
};
const links = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Point of sale", icon: ShoppingCart },
  { label: "Inventory", icon: Boxes },
  { label: "Warehouse", icon: Boxes },
  { label: "Purchasing", icon: Truck },
  { label: "Operations", icon: ClipboardCheck },
  { label: "Invoices", icon: FileText },
  { label: "Accounting & banking", icon: Wallet },
  { label: "Products", icon: Package },
  { label: "Customers", icon: Users },
  { label: "Sales & reports", icon: BarChart3 },
  { label: "AI insights", icon: Sparkles },
  { label: "Support centre", icon: Headset },
  { label: "Extensions & integrations", icon: Puzzle },
];

const formatMoney = (amount: string, currency: string) =>
  new Intl.NumberFormat("en-BH", { style: "currency", currency, minimumFractionDigits: 3, maximumFractionDigits: 3 }).format(Number(amount));

export default function App() {
  const {language,setLanguage,t}=useLanguage();
  const [api, setApi] = useState("checking");
  const [page, setPage] = useState("Overview");
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [summaryError, setSummaryError] = useState("");
  const [moduleSettings,setModuleSettings]=useState<Record<string,boolean>|null>(null);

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

  useEffect(() => {
    if (user && ["SUPPORT_AGENT", "SUPPORT_SUPERVISOR"].includes(user.role)) setPage("Support centre");
  }, [user]);

  useEffect(() => {
    if (!user) { setModuleSettings(null); return; }
    fetch("/api/modules", { credentials: "include" }).then(async r => { if (!r.ok) throw new Error("modules"); return r.json(); }).then(b => setModuleSettings(Object.fromEntries((b.data.modules as {key:string;enabled:boolean}[]).map(m => [m.key,m.enabled])))).catch(() => setModuleSettings(null));
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSummary(null);
      return;
    }
    fetch("/api/dashboard/summary", { credentials: "include" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Dashboard data could not be loaded.");
        const body = await response.json();
        setSummary(body.data as DashboardSummary);
        setSummaryError("");
      })
      .catch(() => setSummaryError("Live figures are unavailable. Check the database connection."));
  }, [user]);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => undefined);
    setUser(null);
    setPage("Overview");
  }

  if (!authReady) return <div className="auth-loading">Loading your secure BizNexa workspace…</div>;
  if (!user) return <LoginPage onLogin={setUser} />;

  const canSeeReports = ["OWNER", "ADMIN", "MANAGER"].includes(user.role);
  const canManageBusiness = ["OWNER", "ADMIN"].includes(user.role);
  const moduleKeyByLabel:Record<string,string>={"Point of sale":"POS","Inventory":"INVENTORY","Warehouse":"WAREHOUSE","Purchasing":"PURCHASING","Operations":"OPERATIONS","Invoices":"INVOICES","Accounting & banking":"ACCOUNTING","Products":"PRODUCTS","Customers":"CUSTOMERS","Sales & reports":"REPORTS","AI insights":"AI_INSIGHTS","Support centre":"SUPPORT"};
  const visibleLinks = links.filter((item) => {
    if (["SUPPORT_AGENT", "SUPPORT_SUPERVISOR"].includes(user.role)) return item.label === "Support centre";
    if (item.label === "Extensions & integrations") return canManageBusiness;
    const moduleKey=moduleKeyByLabel[item.label];
    if(moduleKey&&moduleSettings&&moduleSettings[moduleKey]===false)return false;
    if (!canManageBusiness && ["Products", "Customers", "Purchasing", "Operations", "Invoices", "Accounting & banking"].includes(item.label)) return false;
    if (item.label === "Inventory" || item.label === "Warehouse" || item.label === "Sales & reports" || item.label === "AI insights") return canSeeReports;
    return true;
  });
  const maxRevenue = Math.max(1, ...(summary?.chart.map((day) => Number(day.revenue)) ?? [1]));

  return <div className="layout">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">B</span><span>biz<span>nexa</span><small>BUSINESS OS</small></span></div>
      <div className="business"><span className="business-avatar">N</span><span><b>{t("My Business")}</b><small>{t("Single location")}</small></span><ChevronDown size={15}/></div>
      <p className="nav-label">{t("WORKSPACE")}</p>
      <nav>{visibleLinks.map(({label,icon:Icon}) => <button key={label} className={page===label?"nav-item active":"nav-item"} onClick={()=>setPage(label)}><Icon size={18}/>{t(label)}</button>)}</nav>
      <div className="side-bottom">
        {canManageBusiness&&<button className="nav-item" onClick={()=>setPage("Extensions & integrations")}><Settings size={18}/>{t("Settings")}</button>}
        <button className="nav-item" onClick={()=>setPage("Support centre")}><CircleHelp size={18}/>{t("Help centre")}</button>
        <div className="user"><div className="user-avatar">{user.name.slice(0,2).toUpperCase()}</div><span><b>{user.name}</b><small>{user.role.toLowerCase()}</small></span><button className="logout-button" onClick={()=>void logout()} aria-label={t("Sign out")} title={t("Sign out")}><LogOut size={16}/></button></div>
      </div>
    </aside>
    <main className="main">
      <header className="topbar"><div>{t("Workspace")} <span>/</span> <b>{t(page)}</b></div><div className="top-actions"><button className="language-toggle" onClick={()=>setLanguage(language==="en"?"ar":"en")} aria-label={language==="en"?"العربية":"English"}>{language==="en"?"العربية":"English"}</button><span className="api"><i className={api==="online"?"good":""}/>{api==="checking"?t("Checking API"):api==="online"?t("API connected"):t("API offline")}</span><button aria-label="Search"><Search size={18}/></button><button aria-label="Notifications"><Bell size={18}/></button><div className="user-avatar">{user.name.slice(0,2).toUpperCase()}</div></div></header>
      <section className="content">
        {page === "Invoices" ? <InvoicesPage /> :
         page === "Support centre" ? <SupportPage user={user} /> :
         page === "Warehouse" ? <WarehousePage /> :
         page === "Extensions & integrations" ? <ExtensionsPage user={user} /> :
         page === "Accounting & banking" ? <FinancePage /> :
         page === "Operations" ? <OperationsPage /> :
         page === "Purchasing" ? <PurchasingPage /> :
         page === "Inventory" ? <InventoryPage /> :
         page === "Products" ? <ProductsPage /> :
         page === "Point of sale" ? <PosPage /> :
         page === "Sales & reports" && canSeeReports ? <ReportsPage /> :
         page === "AI insights" && canSeeReports ? <AIInsightsPage /> :
         page === "Customers" ? <CustomersPage /> :
         <>
          <div className="welcome"><div><p className="eyebrow">{t("YOUR BUSINESS AT A GLANCE")}</p><h1>{t("Welcome back")}, {user.name.split(" ")[0]} <span>✦</span></h1><p className="muted">{t("A clearer view of your business starts here.")}</p></div><button className="primary" onClick={()=>setPage("Point of sale")}><CreditCard size={17}/> {t("New sale")}</button></div>
          <div className="notice"><Activity size={18}/><p><b>Your BizNexa workspace is ready.</b> Live business figures update from your sales and inventory records.</p><span>{summary ? t("LIVE DATA") : t("CONNECTING")}</span></div>
          {summaryError && <p className="dashboard-error">{summaryError}</p>}
          <div className="section-title"><div><h2>{t("Business overview")}</h2><p>Last 7 days · {summary?.currency ?? "BHD"}</p></div><button className="secondary" onClick={()=>{setSummary(null);setSummaryError("");fetch("/api/dashboard/summary",{credentials:"include"}).then(async r=>{if(!r.ok)throw new Error();const b=await r.json();setSummary(b.data)}).catch(()=>setSummaryError("Could not refresh dashboard data."));}}>{t("Refresh data")}</button></div>
          <div className="stats">
            <article><div className="stat-head">{t("Sales revenue")} <span className="stat-icon purple"><CreditCard size={18}/></span></div><strong>{summary ? formatMoney(summary.revenue, summary.currency) : "—"}</strong><small>Completed sales · last 7 days</small></article>
            <article><div className="stat-head">{t("Orders")} <span className="stat-icon blue"><ShoppingCart size={18}/></span></div><strong>{summary?.orders ?? "—"}</strong><small>Completed transactions · last 7 days</small></article>
            <article><div className="stat-head">{t("Active products")} <span className="stat-icon orange"><Package size={18}/></span></div><strong>{summary?.products ?? "—"}</strong><small>{summary?.lowStock ?? "—"} items at or below reorder level</small></article>
            <article><div className="stat-head">{t("Customers")} <span className="stat-icon green"><Users size={18}/></span></div><strong>{summary?.customers ?? "—"}</strong><small>Customer records</small></article>
          </div>
          <div className="panels">
            <section className="panel"><div className="panel-title"><div><h3>{t("Sales performance")}</h3><p>{t("Daily revenue · last 7 days")}</p></div><span>LIVE REPORTS</span></div>
              {summary?.chart ? <div className="dashboard-chart">{summary.chart.map((day) => <div className="chart-column" key={day.label}><div className="chart-value">{Number(day.revenue) > 0 ? Number(day.revenue).toFixed(3) : ""}</div><div className="chart-track"><div className="chart-bar" style={{height: `${Math.max(3, Number(day.revenue) / maxRevenue * 100)}%`}} /></div><b>{day.label}</b></div>)}</div> : <div className="chart-empty"><div><BarChart3 size={26}/><b>{summaryError ? "Dashboard data unavailable" : "Loading sales activity…"}</b><p>Sales activity will appear here as transactions are recorded.</p></div></div>}
            </section>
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
