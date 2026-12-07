import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";

type Product={id:string;sku:string;name:string;imageUrl?:string|null;price:string;stock:number};
type CartLine={product:Product;quantity:number};

export default function PosPage(){
  const [products,setProducts]=useState<Product[]>([]);
  const [cart,setCart]=useState<CartLine[]>([]);
  const [query,setQuery]=useState("");
  const [paymentMethod,setPaymentMethod]=useState("CASH");
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const vatRate=Number(import.meta.env.VITE_VAT_RATE_PERCENT??10);

  async function load(){
    setLoading(true);setError("");
    try{const r=await fetch("/api/products");const b=await r.json();if(!r.ok)throw new Error(b.error??"Could not load products");setProducts(b.data);}
    catch(e){setError(e instanceof Error?e.message:"Could not load products");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  const visible=useMemo(()=>products.filter(p=>(p.name+" "+p.sku).toLowerCase().includes(query.toLowerCase())&&p.stock>0),[products,query]);
  const subtotal=cart.reduce((sum,line)=>sum+Math.round(Number(line.product.price)*1000)*line.quantity,0);
  const vat=Math.round(subtotal*vatRate/100);
  const fmt=(fils:number)=>(fils/1000).toFixed(3);
  function add(product:Product){
    setMessage("");setCart(old=>{const found=old.find(x=>x.product.id===product.id);if(found)return old.map(x=>x.product.id===product.id?{...x,quantity:Math.min(x.quantity+1,product.stock)}:x);return [...old,{product,quantity:1}];});
  }
  function change(id:string,delta:number){
    setCart(old=>old.map(x=>x.product.id===id?{...x,quantity:Math.min(x.product.stock,x.quantity+delta)}:x).filter(x=>x.quantity>0));
  }
  async function checkout(){
    setBusy(true);setError("");setMessage("");
    try{
      const response=await fetch("/api/sales",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart.map(x=>({productId:x.product.id,quantity:x.quantity})),paymentMethod})});
      const body=await response.json();if(!response.ok)throw new Error(body.error??"Checkout failed");
      setMessage("Sale completed · Receipt "+body.data.receiptNumber+" · BD "+Number(body.data.total).toFixed(3));
      setCart([]);await load();
    }catch(e){setError(e instanceof Error?e.message:"Checkout failed");}
    finally{setBusy(false);}
  }
  return <section className="module-page"><div className="module-heading"><div><p className="eyebrow">CHECKOUT</p><h2>Point of sale</h2><p>Build a bill, collect payment and update stock automatically.</p></div><span className="pos-live">● LIVE CATALOGUE</span></div>
    {message&&<div className="success-message">{message}</div>}{error&&<div className="inline-error">{error}</div>}
    <div className="pos-layout"><section className="pos-products"><div className="search-field pos-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products or scan SKU"/></div>
      {loading?<div className="empty-state">Loading catalogue…</div>:error&&!products.length?<div className="empty-state">{error}</div>:<div className="pos-product-grid">{visible.map(p=><button key={p.id} className="pos-product" onClick={()=>add(p)}>{p.imageUrl?<img className="pos-product-image" src={p.imageUrl} alt="" loading="lazy"/>:<span className="pos-product-icon">▦</span>}<b>{p.name}</b><small>{p.sku} · {p.stock} available</small><strong>BD {Number(p.price).toFixed(3)}</strong></button>)}{visible.length===0&&<div className="empty-state">No available products found.</div>}</div>}
    </section><aside className="cart-panel"><div className="cart-heading"><div><h3>Current bill</h3><p>{cart.reduce((s,x)=>s+x.quantity,0)} items</p></div><ShoppingCart size={19}/></div>
      <div className="cart-lines">{cart.map(line=><div className="cart-line" key={line.product.id}><div className="cart-line-name"><b>{line.product.name}</b><small>BD {Number(line.product.price).toFixed(3)} each</small></div><div className="qty-control"><button onClick={()=>change(line.product.id,-1)} aria-label="Decrease"><Minus size={12}/></button><span>{line.quantity}</span><button onClick={()=>change(line.product.id,1)} disabled={line.quantity>=line.product.stock} aria-label="Increase"><Plus size={12}/></button></div><b className="line-total">BD {fmt(Math.round(Number(line.product.price)*1000)*line.quantity)}</b><button className="remove-line" onClick={()=>setCart(old=>old.filter(x=>x.product.id!==line.product.id))} aria-label="Remove"><Trash2 size={14}/></button></div>)}
      {!cart.length&&<div className="cart-empty"><ShoppingCart size={25}/><b>Your bill is empty</b><p>Select products to start a sale.</p></div>}</div>
      <div className="cart-summary"><div><span>Subtotal</span><b>BD {fmt(subtotal)}</b></div><div><span>VAT ({vatRate}%)</span><b>BD {fmt(vat)}</b></div><div className="cart-total"><span>Total due</span><strong>BD {fmt(subtotal+vat)}</strong></div>
      <label className="payment-label">Payment method<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="CASH">Cash</option><option value="CARD">Card / POS terminal</option><option value="BANK_TRANSFER">Bank transfer</option><option value="SPLIT">Split payment</option></select></label>
      <button className="primary checkout-button" disabled={!cart.length||busy} onClick={()=>void checkout()}>{busy?"Processing…":"Complete sale · BD "+fmt(subtotal+vat)}</button>
      <small className="checkout-note">Totals and stock deductions are verified on the server.</small></div>
    </aside></div>
  </section>;
}
