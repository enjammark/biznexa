import { FormEvent,useEffect,useState,type ChangeEvent } from "react";
import { useLanguage } from "./i18n";
import { Download,Plus,RefreshCw,Search,Users,Upload } from "lucide-react";
import { parseCsv,csvHeaderMap } from "./csv";

type Customer={id:string;name:string;email:string|null;phone:string|null;createdAt:string};

export default function CustomersPage(){
 const {t}=useLanguage();
 const [items,setItems]=useState<Customer[]>([]);const [query,setQuery]=useState("");const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [open,setOpen]=useState(false);const [saving,setSaving]=useState(false);const [formError,setFormError]=useState("");const [form,setForm]=useState({name:"",email:"",phone:""});const [importing,setImporting]=useState(false);const [importMessage,setImportMessage]=useState("");const [importError,setImportError]=useState("");
 async function load(){setLoading(true);setError("");try{const r=await fetch("/api/customers?q="+encodeURIComponent(query));const b=await r.json();if(!r.ok)throw new Error(b.error??"Could not load customers");setItems(b.data);}catch(e){setError(e instanceof Error?e.message:"Could not load customers");}finally{setLoading(false);}}
 useEffect(()=>{const handle=setTimeout(()=>void load(),180);return()=>clearTimeout(handle);},[query]);
  function exportCsv() {
    const safe = (value: unknown) => {
      const raw = String(value ?? "");
      const protectedValue = ["=", "+", "-", "@", "\t", "\r"].includes(raw[0] ?? "") ? "'" + raw : raw;
      return "\"" + protectedValue.replace(/"/g, "\"\"") + "\"";
    };
    const rows = [["Name", "Email", "Phone", "Added"], ...items.map(c => [c.name, c.email ?? "", c.phone ?? "", c.createdAt])];
    const csv = "\uFEFF" + rows.map(row => row.map(safe).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "biznexa-customers.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

 async function importCsv(event:ChangeEvent<HTMLInputElement>){const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(!file)return;setImporting(true);setImportMessage("");setImportError("");try{const parsed=parseCsv(await file.text());if(parsed.length<2)throw new Error("The CSV must contain a header and at least one customer row.");const h=csvHeaderMap(parsed[0]);const name=h.name,email=h.email,phone=h.phone;if(name===undefined)throw new Error("Required CSV column: Name.");const rows=parsed.slice(1).map((row,i)=>{const customerName=row[name]?.trim();if(!customerName||customerName.length<2)throw new Error("Invalid customer name on CSV row "+(i+2)+".");return{name:customerName,email:email===undefined?undefined:(row[email]?.trim()||undefined),phone:phone===undefined?undefined:(row[phone]?.trim()||undefined)};});const r=await fetch("/api/customers/import",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({rows})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Customer import failed.");setImportMessage("Imported "+b.data.imported+" customers; skipped "+b.data.skipped+" existing records.");await load();}catch(e){setImportError(e instanceof Error?e.message:"Could not import customers.");}finally{setImporting(false);}}
 async function submit(e:FormEvent){e.preventDefault();setSaving(true);setFormError("");try{const r=await fetch("/api/customers",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(form)});const b=await r.json();if(!r.ok)throw new Error(b.error??"Could not create customer");setForm({name:"",email:"",phone:""});setOpen(false);await load();}catch(e){setFormError(e instanceof Error?e.message:"Could not create customer");}finally{setSaving(false);}}
 return <section className="module-page"><div className="module-heading"><div><p className="eyebrow">RELATIONSHIPS</p><h2>{t("Customers")}</h2><p>{t("Manage customer records and contact details.")}</p></div><button className="primary" onClick={()=>setOpen(!open)}><Plus size={16}/> {t("Add customer")}</button></div>
 {importMessage&&<p className="success-message">{importMessage}</p>}{importError&&<p className="inline-error">{importError}</p>}{open&&<form className="product-form" onSubmit={submit}><div className="form-title"><b>{t("Add customer")}</b><span>Capture a name and optional contact details.</span></div><div className="form-grid"><label>Customer name<input required minLength={2} maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/></label><label>Email<input type="email" value={form.email} onChange={e=>setForm({...form,email:e.target.value})}/></label><label>Phone<input type="tel" maxLength={32} value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label></div>{formError&&<p className="inline-error">{formError}</p>}<div className="form-actions"><button type="button" className="secondary" onClick={()=>setOpen(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?"Saving…":"Save customer"}</button></div></form>}
 <div className="product-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, email or phone"/></div><div className="toolbar-actions"><button className="secondary" onClick={exportCsv} disabled={!items.length}><Download size={14}/> {t("Export CSV")}</button><a className="secondary" href="/api/exports/customers.xls">{t("Export Excel")}</a><label className="secondary" style={{cursor:"pointer"}}><Upload size={14}/>{importing?"Importing…":"Import CSV"}<input type="file" accept=".csv,text/csv" onChange={importCsv} disabled={importing} style={{display:"none"}}/></label><button className="secondary" onClick={()=>void load()}><RefreshCw size={14}/> Refresh</button></div></div>
 {error?<div className="empty-state"><b>Customers unavailable</b><p>{error}</p></div>:loading?<div className="empty-state">Loading customers…</div>:<div className="product-table-wrap"><table className="product-table"><thead><tr><th>CUSTOMER</th><th>EMAIL</th><th>PHONE</th><th>ADDED</th></tr></thead><tbody>{items.map(c=><tr key={c.id}><td><div className="customer-name"><span><Users size={15}/></span><b>{c.name}</b></div></td><td>{c.email||"—"}</td><td>{c.phone||"—"}</td><td>{new Date(c.createdAt).toLocaleDateString()}</td></tr>)}{!items.length&&<tr><td colSpan={4} className="no-results">No customers found. Add your first customer.</td></tr>}</tbody></table></div>}
 </section>;
}
