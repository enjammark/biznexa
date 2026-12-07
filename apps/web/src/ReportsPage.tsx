import { useEffect, useState } from "react";
import { BarChart3, Download, RefreshCw, TrendingUp } from "lucide-react";

type Report={today:{sales:number;revenue:string};month:{sales:number;revenue:string};topProducts:{id:string;name:string;sku:string;quantity:number;revenue:string}[];recentSales:{id:string;receiptNumber:string;total:string;createdAt:string;cashier:{name:string}}[]};

export default function ReportsPage(){
 const [data,setData]=useState<Report|null>(null);const [error,setError]=useState("");const [busy,setBusy]=useState(true);
 async function load(){setBusy(true);setError("");try{const r=await fetch("/api/sales/reports/summary");const b=await r.json();if(!r.ok)throw new Error(b.error??"Could not load reports");setData(b);}catch(e){setError(e instanceof Error?e.message:"Could not load reports");}finally{setBusy(false);}}
 useEffect(()=>{void load();},[]);
 return <section className="module-page"><div className="module-heading"><div><p className="eyebrow">BUSINESS INTELLIGENCE</p><h2>Sales & reports</h2><p>Revenue, transactions and your best-selling products.</p></div><div className="toolbar-actions"><a className="secondary" href="/api/sales/reports/export.csv"><Download size={14}/> Export CSV</a><button className="secondary" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></div></div>
 {error&&<div className="empty-state"><b>Reports unavailable</b><p>{error}</p></div>}
 {busy&&!data?<div className="empty-state">Loading reports…</div>:data&&<><div className="stats"><article><div className="stat-head">Today's revenue <span className="stat-icon purple"><TrendingUp size={18}/></span></div><strong>BD {Number(data.today.revenue).toFixed(3)}</strong><small>{data.today.sales} completed sales</small></article><article><div className="stat-head">This month's revenue <span className="stat-icon green"><BarChart3 size={18}/></span></div><strong>BD {Number(data.month.revenue).toFixed(3)}</strong><small>{data.month.sales} completed sales</small></article></div>
 <div className="reports-grid"><section className="panel"><div className="panel-title"><div><h3>Top 5 products</h3><p>By units sold this month</p></div></div>{data.topProducts.length?<div className="report-list">{data.topProducts.map((p,i)=><div key={p.id}><span className="rank">{i+1}</span><span className="report-product"><b>{p.name}</b><small>{p.sku}</small></span><b>{p.quantity} sold</b></div>)}</div>:<div className="empty-state">Your top products will appear after the first sale.</div>}</section>
 <section className="panel"><div className="panel-title"><div><h3>Recent sales</h3><p>Latest completed transactions</p></div></div>{data.recentSales.length?<div className="report-list">{data.recentSales.map(s=><div key={s.id}><span className="receipt-dot">↗</span><span className="report-product"><b>{s.receiptNumber}</b><small>{new Date(s.createdAt).toLocaleString()}</small></span><b>BD {Number(s.total).toFixed(3)}</b></div>)}</div>:<div className="empty-state">No sales recorded yet.</div>}</section></div></>}
 </section>;
}
