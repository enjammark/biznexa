import { FormEvent, useEffect, useState, type ChangeEvent } from "react";
import { useLanguage } from "./i18n";
import { ArrowDownCircle, ArrowUpCircle, ClipboardList, RefreshCw, Upload } from "lucide-react";
import { parseCsv,csvHeaderMap } from "./csv";

type Product = { id: string; sku: string; name: string; stock: number; reorderAt: number; type:"PRODUCT"|"SERVICE" };type Location={id:string;code:string;name:string;isDefault:boolean};
type Movement = {
  id: string;
  quantity: number;
  beforeStock: number;
  afterStock: number;
  reason: string;
  createdAt: string;
  product: { id: string; sku: string; name: string };
  user: { name: string; role: string };
  location?: {name:string;code:string}|null;
};

export default function InventoryPage() {
 const {t}=useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [locations,setLocations]=useState<Location[]>([]);
  const [locationId,setLocationId]=useState("");
  const [movements, setMovements] = useState<Movement[]>([]);
  const [productId, setProductId] = useState("");
  const [change, setChange] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [importing,setImporting]=useState(false);

  async function load(preferredLocationId?:string) {
    setLoading(true);setError("");
    try {
      const [p,m,l]=await Promise.all([
        fetch("/api/products",{credentials:"include"}),
        fetch("/api/inventory/movements",{credentials:"include"}),
        fetch("/api/warehouse/locations",{credentials:"include"}),
      ]);
      const [pb,mb,lb]=await Promise.all([p.json(),m.json(),l.json()]);
      if(!p.ok)throw new Error(pb.error??"Products could not be loaded.");
      if(!m.ok)throw new Error(mb.error??"Inventory history could not be loaded.");
      if(!l.ok)throw new Error(lb.error??"Warehouse locations could not be loaded.");
      const locs=lb.data as Location[];setLocations(locs);
      const target=preferredLocationId||locationId||locs.find(x=>x.isDefault)?.id||locs[0]?.id||"";
      setLocationId(target);
      if(target){
        const sr=await fetch("/api/warehouse/locations/"+target+"/stocks",{credentials:"include"});const sb=await sr.json();
        if(!sr.ok)throw new Error(sb.error??"Location stock could not be loaded.");
        const quantities=new Map((sb.data as {productId:string;quantity:number}[]).map(x=>[x.productId,x.quantity]));
        setProducts((pb.data as Product[]).map(product=>({...product,stock:product.type==="PRODUCT"?(quantities.get(product.id)??0):0})));
      }else setProducts(pb.data);
      setMovements(mb.data);
      setProductId(current=>current||(pb.data.find((product:Product)=>product.type==="PRODUCT")?.id??""));
    } catch(err) {setError(err instanceof Error?err.message:"Inventory could not be loaded.");}
    finally {setLoading(false);}
  }
  useEffect(() => { void load(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/inventory/adjustments", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, locationId, change: Number(change), reason }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Adjustment could not be saved.");
      setNotice(`Stock updated: ${body.data.beforeStock} → ${body.data.afterStock} for ${body.data.product.name}.`);
      setChange("");
      setReason("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Adjustment could not be saved.");
    } finally {
      setSaving(false);
    }
  }


  async function importOpeningBalances(event:ChangeEvent<HTMLInputElement>){const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(!file)return;setImporting(true);setError("");setNotice("");try{const parsed=parseCsv(await file.text());if(parsed.length<2)throw new Error("The CSV must contain a header and at least one opening balance row.");const h=csvHeaderMap(parsed[0]);const sku=h.sku,stock=h.openingstock??h.stock??h.quantity;if(sku===undefined||stock===undefined)throw new Error("Required CSV columns: SKU and Opening stock.");const rows=parsed.slice(1).map((row,i)=>{const value=Number(row[stock]);if(!row[sku]?.trim()||!Number.isInteger(value)||value<0)throw new Error("Invalid SKU or opening stock on CSV row "+(i+2)+".");return{sku:row[sku].trim(),stock:value};});const r=await fetch("/api/inventory/opening-balances/import",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({locationId,rows})});const b=await r.json();if(!r.ok)throw new Error(b.error||"Opening balance import failed.");setNotice("Opening balances updated for "+b.data.updated+" products; "+b.data.unchanged+" were already at the requested quantity.");await load();}catch(e){setError(e instanceof Error?e.message:"Could not import opening balances.");}finally{setImporting(false);}}

  const selected = products.find(product => product.id === productId);
  return <section className="module-page">
    <div className="module-heading">
      <div><p className="eyebrow">STOCK CONTROL</p><h2>{t("Inventory adjustments")}</h2><p>{t("Correct stock counts with a recorded reason and a complete movement history.")}</p></div>
      <div className="toolbar-actions"><label className="secondary" style={{cursor:"pointer"}}><Upload size={14}/>{importing?"Importing…":t("Import opening balances")}<input type="file" accept=".csv,text/csv" onChange={importOpeningBalances} disabled={importing} style={{display:"none"}}/></label><a className="secondary" href="/api/exports/inventory.xls">{t("Export Excel")}</a><button className="secondary" onClick={() => void load()} disabled={loading}><RefreshCw size={15}/> {t("Refresh")}</button></div>
    </div>
    <div className="stats">
      <article><div className="stat-head">{t("Active items")}</div><strong>{products.length}</strong><small>{t("Available in the catalogue")}</small></article>
      <article><div className="stat-head">Low-stock items</div><strong>{products.filter(p => p.type==="PRODUCT" && p.stock <= p.reorderAt).length}</strong><small>At or below reorder level</small></article>
      <article><div className="stat-head">Recorded movements</div><strong>{movements.length}</strong><small>Latest 100 stock changes</small></article>
    </div>
    <form className="product-form" onSubmit={submit}>
      <div className="form-title"><b>Adjust stock quantity</b><span>Use a positive number to add stock or a negative number to remove it.</span></div>
      <div className="form-grid">
        <label>{t("Location")}<select required value={locationId} onChange={e=>void load(e.target.value)}>{locations.map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></label><label>{t("Products")}<select required value={productId} onChange={e => setProductId(e.target.value)}><option value="">Select a product</option>{products.filter(p=>p.type==="PRODUCT").map(p => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label>
        <label>Current stock<input readOnly value={selected?.stock ?? "—"}/></label>
        <label>Quantity change<input required type="number" step="1" min="-1000000" max="1000000" value={change} onChange={e => setChange(e.target.value)} placeholder="e.g. 12 or -3"/></label>
        <label>{t("Reason")}<input required minLength={3} maxLength={240} value={reason} onChange={e => setReason(e.target.value)} placeholder="e.g. Physical stock count correction"/></label>
      </div>
      {selected && change && Number.isInteger(Number(change)) && <p className="muted">Expected stock after adjustment: <b>{selected.stock + Number(change)}</b></p>}
      {error && <p className="inline-error">{error}</p>}
      {notice && <p className="success-message">{notice}</p>}
      <div className="form-actions"><button className="primary" disabled={saving || !productId || !change || !reason.trim() || Number(change) === 0}>{saving ? "Saving…" : "Save stock adjustment"}</button></div>
    </form>
    <div className="section-title"><div><h2><ClipboardList size={18}/> Stock movement history</h2><p>Who changed stock, when it changed, and the reason recorded</p></div></div>
    {loading ? <div className="empty-state">Loading inventory history…</div> : error && !movements.length ? <div className="empty-state">{error}</div> :
      <div className="product-table-wrap"><table className="product-table"><thead><tr><th>DATE</th><th>{t("Location")}</th><th>{t("Products")}</th><th>{t("Quantity change")}</th><th>BEFORE</th><th>AFTER</th><th>REASON</th><th>UPDATED BY</th></tr></thead><tbody>
        {movements.map(m => <tr key={m.id}><td>{new Date(m.createdAt).toLocaleString()}</td><td>{m.location?.name||"—"}</td><td><b>{m.product.name}</b><br/><small>{m.product.sku}</small></td><td><span className={m.quantity > 0 ? "stock-ok" : "stock-low"}>{m.quantity > 0 ? <ArrowUpCircle size={13}/> : <ArrowDownCircle size={13}/>}{m.quantity > 0 ? "+" : ""}{m.quantity}</span></td><td>{m.beforeStock}</td><td><b>{m.afterStock}</b></td><td>{m.reason}</td><td>{m.user.name}<br/><small>{m.user.role.toLowerCase()}</small></td></tr>)}
        {movements.length === 0 && <tr><td colSpan={8} className="no-results">No manual stock adjustments recorded yet.</td></tr>}
      </tbody></table></div>}
  </section>;
}
