import { FormEvent, useEffect, useState, type ChangeEvent } from "react";
import { useLanguage } from "./i18n";
import { Download, Plus, RefreshCw, Search, Upload } from "lucide-react";
import { parseCsv, csvHeaderMap } from "./csv";

type Product = { id: string; sku: string; barcode?: string | null; type: "PRODUCT"|"SERVICE"; name: string; imageUrl?: string | null; price: string; stock: number; reorderAt: number };
type Category = { id: string; name: string };
type ProductResponse = { data: Product[] };

export default function ProductsPage() {
 const {t}=useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [newCategory, setNewCategory] = useState("");
  const [categoryError, setCategoryError] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [importing,setImporting]=useState(false);
  const [importMessage,setImportMessage]=useState("");
  const [importError,setImportError]=useState("");
  const [form, setForm] = useState({ sku: "", barcode: "", type: "PRODUCT", name: "", price: "", stock: "0", reorderAt: "0", categoryId: "", imageUrl: "" });

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const [response, categoryResponse] = await Promise.all([fetch("/api/products"), fetch("/api/categories")]);
      const body = await response.json();
      const categoryBody = await categoryResponse.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load products");
      if (!categoryResponse.ok) throw new Error(categoryBody.error ?? "Could not load categories");
      setProducts((body as ProductResponse).data);
      setCategories(categoryBody.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load products");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadProducts(); }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError("");
    try {
      const response = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku,
          barcode: form.barcode || undefined,
          type: form.type,
          name: form.name,
          price: Number(form.price),
          stock: Number(form.stock),
          reorderAt: Number(form.reorderAt),
          categoryId: form.categoryId || undefined,
          imageUrl: form.imageUrl || undefined,
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not save product");
      setForm({ sku: "", barcode: "", type: "PRODUCT", name: "", price: "", stock: "0", reorderAt: "0", categoryId: "", imageUrl: "" });
      setShowForm(false);
      await loadProducts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  }


  async function importCsv(event: ChangeEvent<HTMLInputElement>) {
    const file=event.currentTarget.files?.[0];event.currentTarget.value="";if(!file)return;
    setImporting(true);setImportMessage("");setImportError("");
    try{const parsed=parseCsv(await file.text());if(parsed.length<2)throw new Error("The CSV must contain a header and at least one product row.");const h=csvHeaderMap(parsed[0]);const idx=(...keys:string[])=>keys.map(k=>h[k]).find(v=>v!==undefined);const sku=idx("sku"),name=idx("product","item","name"),price=idx("price","unitprice");if(sku===undefined||name===undefined||price===undefined)throw new Error("Required CSV columns: SKU, Product/Name and Price.");const rows=parsed.slice(1).map((row,i)=>{const n=Number(row[price]);const stockIdx=idx("stock","openingstock"),reorderIdx=idx("reorderlevel","reorderat"),typeIdx=idx("type","itemtype"),barcodeIdx=idx("barcode");if(!row[sku]?.trim()||!row[name]?.trim()||!Number.isFinite(n)||n<0)throw new Error("Invalid SKU, item name or price on CSV row "+(i+2)+".");return{sku:row[sku].trim(),name:row[name].trim(),price:n,stock:stockIdx===undefined?0:Number(row[stockIdx]||0),reorderAt:reorderIdx===undefined?0:Number(row[reorderIdx]||0),type:typeIdx===undefined?"PRODUCT":(row[typeIdx].trim().toUpperCase()==="SERVICE"?"SERVICE":"PRODUCT"),barcode:barcodeIdx===undefined?undefined:(row[barcodeIdx]?.trim()||undefined)};});if(rows.some(row=>!Number.isInteger(row.stock)||row.stock<0||!Number.isInteger(row.reorderAt)||row.reorderAt<0))throw new Error("Stock and reorder values must be non-negative whole numbers.");const response=await fetch("/api/products/import",{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify({rows})});const body=await response.json();if(!response.ok)throw new Error(body.error||"Product import failed.");setImportMessage("Imported "+body.data.imported+" products; skipped "+body.data.skipped+" existing SKU/barcode duplicates.");await loadProducts();}catch(e){setImportError(e instanceof Error?e.message:"Could not import products.");}finally{setImporting(false);}
  }

  async function addCategory() {
    setCategoryError("");
    try {
      const response = await fetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: newCategory }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not add category");
      setCategories(old => [...old, body.data]);
      setForm(old => ({ ...old, categoryId: body.data.id }));
      setNewCategory("");
    } catch (err) { setCategoryError(err instanceof Error ? err.message : "Could not add category"); }
  }

  function exportCsv() {
    const safe = (value: unknown) => {
      const raw = String(value ?? "");
      const protectedValue = ["=", "+", "-", "@", "\t", "\r"].includes(raw[0] ?? "") ? "'" + raw : raw;
      return "\"" + protectedValue.replace(/"/g, "\"\"") + "\"";
    };
    const rows = [["Type", "SKU", "Barcode", "Item", "Price", "Stock", "Reorder level"], ...visible.map(p => [p.type, p.sku, p.barcode ?? "", p.name, p.price, p.stock, p.reorderAt])];
    const csv = "\uFEFF" + rows.map(row => row.map(safe).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "biznexa-products.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

const visible = products.filter((product) =>
    (product.name + " " + product.sku + " " + (product.barcode ?? "")).toLowerCase().includes(query.toLowerCase()) && (!lowStockOnly || (product.type === "PRODUCT" && product.stock <= product.reorderAt)),
  );

  return <section className="module-page">
    <div className="module-heading"><div><p className="eyebrow">CATALOGUE</p><h2>{t("Products")}</h2><p>{t("Manage your product catalogue and stock levels.")}</p></div><button className="primary" onClick={() => setShowForm(!showForm)}><Plus size={16}/> {t("Add product")}</button></div>
    {showForm && <form className="product-form" onSubmit={submit}>
      <div className="form-title"><b>{t("Add a product")}</b><span>{t("Required fields are marked in the form.")}</span></div>
      <div className="form-grid">
        <label>{t("Item type")}<select value={form.type} onChange={e=>setForm({...form,type:e.target.value,stock:e.target.value==="SERVICE"?"0":form.stock,reorderAt:e.target.value==="SERVICE"?"0":form.reorderAt})}><option value="PRODUCT">{t("Physical product")}</option><option value="SERVICE">{t("Service (no stock)")}</option></select></label>
        <label>Product name<input required maxLength={160} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Wireless keyboard"/></label>
        <label>{t("SKU")}<input required maxLength={64} value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} placeholder="e.g. KB-1001"/></label>
        <label>{t("Barcode")}<input maxLength={120} value={form.barcode} onChange={e=>setForm({...form,barcode:e.target.value})} placeholder="Scan or enter barcode"/></label>
        <label>Unit price (BHD)<input required type="number" min="0" step="0.001" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="0.000"/></label>
        <label>Opening stock<input required disabled={form.type==="SERVICE"} type="number" min="0" step="1" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label>
        <label>Reorder level<input required disabled={form.type==="SERVICE"} type="number" min="0" step="1" value={form.reorderAt} onChange={e=>setForm({...form,reorderAt:e.target.value})}/></label>
        <label>{t("Category")}<select value={form.categoryId} onChange={e=>setForm({...form,categoryId:e.target.value})}><option value="">Uncategorised</option>{categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
        <label>Product photo URL<input type="url" value={form.imageUrl} onChange={e=>setForm({...form,imageUrl:e.target.value})} placeholder="https://example.com/product.jpg"/></label>
      </div>
      <div className="category-quick-add"><input value={newCategory} onChange={e=>setNewCategory(e.target.value)} placeholder="New category name"/><button type="button" className="secondary" disabled={!newCategory.trim()} onClick={()=>void addCategory()}>Add category</button></div>
      {categoryError && <p className="inline-error">{categoryError}</p>}
      {formError && <p className="inline-error">{formError}</p>}
      <div className="form-actions"><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?"Saving…":"Save product"}</button></div>
    </form>}
    {importMessage&&<p className="success-message">{importMessage}</p>}{importError&&<p className="inline-error">{importError}</p>}
    <div className="product-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products or SKU"/></div><div className="toolbar-actions"><button className="secondary" onClick={exportCsv} disabled={!visible.length}><Download size={14}/> {t("Export CSV")}</button><a className="secondary" href="/api/exports/products.xls">{t("Export Excel")}</a><label className="secondary" style={{cursor:"pointer"}}><Upload size={14}/>{importing?"Importing…":"Import CSV"}<input type="file" accept=".csv,text/csv" onChange={importCsv} disabled={importing} style={{display:"none"}}/></label><button className={lowStockOnly?"secondary filter-active":"secondary"} onClick={()=>setLowStockOnly(!lowStockOnly)}>Low stock ({products.filter(p=>p.type==="PRODUCT"&&p.stock<=p.reorderAt).length})</button><button className="secondary" onClick={()=>void loadProducts()}><RefreshCw size={14}/> Refresh</button></div></div>
    {error ? <div className="empty-state"><b>Products could not be loaded</b><p>{error}</p><small>Check that your dedicated BizNexa PostgreSQL database is configured and migrations have been applied.</small></div> :
      loading ? <div className="empty-state">Loading products…</div> :
      <div className="product-table-wrap"><table className="product-table"><thead><tr><th>ITEM</th><th>SKU / BARCODE</th><th>UNIT PRICE</th><th>ON HAND</th><th>REORDER AT</th><th>STATUS</th></tr></thead><tbody>
        {visible.map(product=><tr key={product.id}><td><div className="product-name-cell">{product.imageUrl?<img src={product.imageUrl} alt="" loading="lazy"/>:<span className="product-photo-placeholder">▦</span>}<b>{product.name}</b><small>{product.type==="SERVICE"?"Service":"Physical product"}</small></div></td><td>{product.sku}<br/><small>{product.barcode||"—"}</small></td><td>BD {Number(product.price).toFixed(3)}</td><td>{product.stock}</td><td>{product.reorderAt}</td><td><span className={product.type==="SERVICE"?"stock-ok":product.stock<=product.reorderAt?"stock-low":"stock-ok"}>{product.type==="SERVICE"?"Service":product.stock<=product.reorderAt?"Low stock":"In stock"}</span></td></tr>)}
        {visible.length===0 && <tr><td colSpan={6} className="no-results">{products.length===0?"No products yet. Add your first product to begin.":lowStockOnly?"No low-stock products found.":"No products match your search."}</td></tr>}
      </tbody></table></div>}
  </section>;
}
