import { useEffect, useState } from "react";
import { useLanguage } from "./i18n";
import { BarChart3, Download, RefreshCw, TrendingUp } from "lucide-react";

type Period = "TODAY" | "7D" | "MONTH" | "ALL";
type Report = {
  period: Period;
  summary: { sales: number; revenue: string };
  topProducts: { id: string; name: string; sku: string; quantity: number; revenue: string }[];
  recentSales: { id: string; receiptNumber: string; total: string; createdAt: string; cashier: { name: string } }[];
};
const periodLabels: Record<Period, string> = { TODAY: "Today", "7D": "Last 7 days", MONTH: "This month", ALL: "All time" };

export default function ReportsPage() {
 const {t}=useLanguage();
  const [data, setData] = useState<Report | null>(null);
  const [period, setPeriod] = useState<Period>("MONTH");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  async function load(selected = period) {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/sales/reports/summary?period=" + selected);
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load reports");
      setData(body);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load reports");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(period); }, [period]);

  return <section className="module-page">
    <div className="module-heading"><div><p className="eyebrow">BUSINESS INTELLIGENCE</p><h2>{t("Sales & reports")}</h2><p>{t("Explore revenue, transactions and your best-selling products.")}</p></div>
      <div className="toolbar-actions"><a className="secondary" href={"/api/sales/reports/export.csv?period=" + period}><Download size={14}/> {t("Export CSV")}</a><a className="secondary" href="/api/exports/sales.xls">{t("Export Excel")}</a><button className="secondary" onClick={() => void load()} disabled={busy}><RefreshCw size={14}/> {t("Refresh")}</button></div>
    </div>
    <div className="report-filters"><label htmlFor="report-period">{t("Reporting period")}</label><select id="report-period" value={period} onChange={(event) => setPeriod(event.target.value as Period)}>{(Object.keys(periodLabels) as Period[]).map((value) => <option key={value} value={value}>{periodLabels[value]}</option>)}</select><span>{periodLabels[period]} · Bahrain time</span></div>
    {error && <div className="empty-state"><b>Reports unavailable</b><p>{error}</p></div>}
    {busy && !data ? <div className="empty-state">Loading reports…</div> : data && <>
      <div className="stats">
        <article><div className="stat-head">{periodLabels[period]} revenue <span className="stat-icon purple"><TrendingUp size={18}/></span></div><strong>BD {Number(data.summary.revenue).toFixed(3)}</strong><small>{data.summary.sales} completed sales</small></article>
        <article><div className="stat-head">Average sale <span className="stat-icon green"><BarChart3 size={18}/></span></div><strong>BD {data.summary.sales ? (Number(data.summary.revenue) / data.summary.sales).toFixed(3) : "0.000"}</strong><small>Revenue divided by completed sales</small></article>
      </div>
      <div className="reports-grid">
        <section className="panel"><div className="panel-title"><div><h3>Top 5 products</h3><p>By units sold · {periodLabels[period].toLowerCase()}</p></div></div>{data.topProducts.length ? <div className="report-list">{data.topProducts.map((product, index) => <div key={product.id}><span className="rank">{index + 1}</span><span className="report-product"><b>{product.name}</b><small>{product.sku}</small></span><b>{product.quantity} sold</b></div>)}</div> : <div className="empty-state">No product sales in this period.</div>}</section>
        <section className="panel"><div className="panel-title"><div><h3>Recent sales</h3><p>Latest completed transactions in this period</p></div></div>{data.recentSales.length ? <div className="report-list">{data.recentSales.map((sale) => <div key={sale.id}><span className="receipt-dot">↗</span><span className="report-product"><b>{sale.receiptNumber}</b><small>{new Date(sale.createdAt).toLocaleString()}</small></span><b>BD {Number(sale.total).toFixed(3)}</b></div>)}</div> : <div className="empty-state">No sales recorded in this period.</div>}</section>
      </div>
    </>}
  </section>;
}
