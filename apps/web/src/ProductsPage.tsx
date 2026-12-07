import { FormEvent, useEffect, useState } from "react";
import { Plus, RefreshCw, Search } from "lucide-react";

type Product = { id: string; sku: string; name: string; price: string; stock: number; reorderAt: number };
type ProductResponse = { data: Product[] };

export default function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({ sku: "", name: "", price: "", stock: "0", reorderAt: "0" });

  async function loadProducts() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/products");
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not load products");
      setProducts((body as ProductResponse).data);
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
          name: form.name,
          price: Number(form.price),
          stock: Number(form.stock),
          reorderAt: Number(form.reorderAt),
        }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Could not save product");
      setForm({ sku: "", name: "", price: "", stock: "0", reorderAt: "0" });
      setShowForm(false);
      await loadProducts();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  }

  const visible = products.filter((product) =>
    (product.name + " " + product.sku).toLowerCase().includes(query.toLowerCase()),
  );

  return <section className="module-page">
    <div className="module-heading"><div><p className="eyebrow">CATALOGUE</p><h2>Products</h2><p>Manage your product catalogue and stock levels.</p></div><button className="primary" onClick={() => setShowForm(!showForm)}><Plus size={16}/> Add product</button></div>
    {showForm && <form className="product-form" onSubmit={submit}>
      <div className="form-title"><b>Add a product</b><span>Required fields are marked in the form.</span></div>
      <div className="form-grid">
        <label>Product name<input required maxLength={160} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="e.g. Wireless keyboard"/></label>
        <label>SKU<input required maxLength={64} value={form.sku} onChange={e=>setForm({...form,sku:e.target.value})} placeholder="e.g. KB-1001"/></label>
        <label>Unit price (BHD)<input required type="number" min="0" step="0.001" value={form.price} onChange={e=>setForm({...form,price:e.target.value})} placeholder="0.000"/></label>
        <label>Opening stock<input required type="number" min="0" step="1" value={form.stock} onChange={e=>setForm({...form,stock:e.target.value})}/></label>
        <label>Reorder level<input required type="number" min="0" step="1" value={form.reorderAt} onChange={e=>setForm({...form,reorderAt:e.target.value})}/></label>
      </div>
      {formError && <p className="inline-error">{formError}</p>}
      <div className="form-actions"><button type="button" className="secondary" onClick={()=>setShowForm(false)}>Cancel</button><button className="primary" disabled={saving}>{saving?"Saving…":"Save product"}</button></div>
    </form>}
    <div className="product-toolbar"><div className="search-field"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products or SKU"/></div><button className="secondary" onClick={()=>void loadProducts()}><RefreshCw size={14}/> Refresh</button></div>
    {error ? <div className="empty-state"><b>Products could not be loaded</b><p>{error}</p><small>Check that your dedicated BizNexa PostgreSQL database is configured and migrations have been applied.</small></div> :
      loading ? <div className="empty-state">Loading products…</div> :
      <div className="product-table-wrap"><table className="product-table"><thead><tr><th>PRODUCT</th><th>SKU</th><th>UNIT PRICE</th><th>ON HAND</th><th>REORDER AT</th><th>STATUS</th></tr></thead><tbody>
        {visible.map(product=><tr key={product.id}><td><b>{product.name}</b></td><td>{product.sku}</td><td>BD {Number(product.price).toFixed(3)}</td><td>{product.stock}</td><td>{product.reorderAt}</td><td><span className={product.stock<=product.reorderAt?"stock-low":"stock-ok"}>{product.stock<=product.reorderAt?"Low stock":"In stock"}</span></td></tr>)}
        {visible.length===0 && <tr><td colSpan={6} className="no-results">{products.length===0?"No products yet. Add your first product to begin.":"No products match your search."}</td></tr>}
      </tbody></table></div>}
  </section>;
}
