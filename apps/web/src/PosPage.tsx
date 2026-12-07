import { useEffect, useMemo, useState } from "react";
import { useLanguage } from "./i18n";
import { Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";

type Product={id:string;sku:string;barcode?:string|null;type:"PRODUCT"|"SERVICE";name:string;imageUrl?:string|null;price:string;stock:number};
type Customer={id:string;name:string;email:string|null};
type Settings={businessName:string;currency:string;vatRate:string};type Location={id:string;code:string;name:string;isDefault:boolean};
type TenderMethod="CASH"|"CARD"|"BANK_TRANSFER";
type CartLine={product:Product;quantity:number};
type CompletedSale={receiptNumber:string;subtotal:string;vatRate:string;vatAmount:string;total:string;paymentMethod:string;createdAt:string;items:{quantity:number;unitPrice:string;lineTotal:string;product:{name:string;sku:string}}[]};

export default function PosPage(){
 const {t}=useLanguage();
  const [products,setProducts]=useState<Product[]>([]);
  const [customers,setCustomers]=useState<Customer[]>([]);
  const [settings,setSettings]=useState<Settings>({businessName:"My Business",currency:"BHD",vatRate:"10"});
  const [customerId,setCustomerId]=useState("");
  const [locations,setLocations]=useState<Location[]>([]);
  const [locationId,setLocationId]=useState("");
  const [cart,setCart]=useState<CartLine[]>([]);
  const [query,setQuery]=useState("");
  const [paymentMethod,setPaymentMethod]=useState("CASH");
  const [splitTenders,setSplitTenders]=useState<{method:TenderMethod;amount:string}[]>([{method:"CASH",amount:""},{method:"CARD",amount:""}]);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [lastSale,setLastSale]=useState<CompletedSale|null>(null);
  const [error,setError]=useState("");
  const vatRate=Number(settings.vatRate);
  const currency=settings.currency;
  const money=(value:number|string)=>`${currency} ${Number(value).toFixed(3)}`;

  async function load(preferredLocationId?:string){
    setLoading(true);setError("");
    try{
      const [r,c,s,l]=await Promise.all([fetch("/api/products",{credentials:"include"}),fetch("/api/customers",{credentials:"include"}),fetch("/api/operations/settings",{credentials:"include"}),fetch("/api/warehouse/locations",{credentials:"include"})]);
      const [b,cb,sb,lb]=await Promise.all([r.json(),c.json(),s.json(),l.json()]);
      if(!r.ok)throw new Error(b.error??"Could not load products");
      if(!c.ok)throw new Error(cb.error??"Could not load customers");
      if(!s.ok)throw new Error(sb.error??"Could not load business settings");
      if(!l.ok)throw new Error(lb.error??"Could not load warehouse locations");
      const locs=lb.data as Location[];setLocations(locs);
      const target=preferredLocationId||locationId||locs.find(x=>x.isDefault)?.id||locs[0]?.id||"";
      setLocationId(target);
      if(target){
        const sr=await fetch("/api/warehouse/locations/"+target+"/stocks",{credentials:"include"});const sb2=await sr.json();
        if(!sr.ok)throw new Error(sb2.error??"Could not load location stock");
        const quantities=new Map((sb2.data as {productId:string;quantity:number}[]).map(x=>[x.productId,x.quantity]));
        setProducts((b.data as Product[]).map(p=>({...p,stock:p.type==="PRODUCT"?(quantities.get(p.id)??0):0})));
      }else setProducts(b.data);
      setCustomers(cb.data);setSettings(sb.data);
    }catch(e){setError(e instanceof Error?e.message:"Could not load products");}
    finally{setLoading(false);}
  }
  useEffect(()=>{void load();},[]);
  const visible=useMemo(()=>products.filter(p=>(p.name+" "+p.sku+" "+(p.barcode??"")).toLowerCase().includes(query.toLowerCase())&&(p.type==="SERVICE"||p.stock>0)),[products,query]);
  const subtotal=cart.reduce((sum,line)=>sum+Math.round(Number(line.product.price)*1000)*line.quantity,0);
  const vat=Math.round(subtotal*vatRate/100);
  const fmt=(fils:number)=>(fils/1000).toFixed(3);
  function add(product:Product){
    setMessage("");setCart(old=>{const found=old.find(x=>x.product.id===product.id);if(found)return old.map(x=>x.product.id===product.id?{...x,quantity:product.type==="SERVICE"?x.quantity+1:Math.min(x.quantity+1,product.stock)}:x);return [...old,{product,quantity:1}];});
  }
  function change(id:string,delta:number){
    setCart(old=>old.map(x=>x.product.id===id?{...x,quantity:x.product.type==="SERVICE"?Math.max(0,x.quantity+delta):Math.min(x.product.stock,x.quantity+delta)}:x).filter(x=>x.quantity>0));
  }
  async function checkout(){
    setBusy(true);setError("");setMessage("");
    try{
      const response=await fetch("/api/sales",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({items:cart.map(x=>({productId:x.product.id,quantity:x.quantity})),paymentMethod,customerId:customerId||undefined,locationId:locationId||undefined,payments:paymentMethod==="SPLIT"?splitTenders.map(t=>({method:t.method,amount:Number(t.amount)})):undefined})});
      const body=await response.json();if(!response.ok)throw new Error(body.error??"Checkout failed");
      setLastSale(body.data as CompletedSale);
      setMessage("Sale completed · Receipt "+body.data.receiptNumber+" · "+money(body.data.total));
      setCart([]);await load(locationId);
    }catch(e){setError(e instanceof Error?e.message:"Checkout failed");}
    finally{setBusy(false);}
  }
  return <section className="module-page"><div className="module-heading"><div><p className="eyebrow">CHECKOUT</p><h2>{t("Point of sale")}</h2><p>{t("Build a bill, collect payment and update stock automatically.")}</p></div><span className="pos-live">● LIVE CATALOGUE</span></div>
    {message&&<div className="success-message">{message}</div>}{error&&<div className="inline-error">{error}</div>}
    {lastSale&&<section className="receipt-paper"><div className="receipt-brand"><span className="brand-mark">B</span><div><b>BizNexa</b><small>SALES RECEIPT</small></div></div><div className="receipt-meta"><b>{lastSale.receiptNumber}</b><span>{new Date(lastSale.createdAt).toLocaleString()}</span></div><div className="receipt-items">{lastSale.items.map((item,i)=><div key={i}><span>{item.quantity} × {item.product.name}<small>{item.product.sku}</small></span><b>{money(item.lineTotal)}</b></div>)}</div><div className="receipt-totals"><div><span>{t("Subtotal")}</span><b>{money(lastSale.subtotal)}</b></div><div><span>VAT ({Number(lastSale.vatRate).toFixed(2)}%)</span><b>{money(lastSale.vatAmount)}</b></div><div className="receipt-grand"><span>Total paid</span><strong>{money(lastSale.total)}</strong></div><div><span>Payment</span><b>{lastSale.paymentMethod.replace("_"," ")}</b></div></div><p className="receipt-thanks">Thank you for your purchase.</p><div className="receipt-buttons no-print"><button className="primary" onClick={()=>window.print()}>{t("Print / Save as PDF")}</button><button className="secondary receipt-close" onClick={()=>setLastSale(null)}>{t("Close receipt")}</button></div></section>}
    <div className="pos-layout"><section className="pos-products"><div className="search-field pos-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){const match=products.find(p=>p.barcode===query.trim()||p.sku.toLowerCase()===query.trim().toLowerCase());if(match&&(match.type==="SERVICE"||match.stock>0)){add(match);setQuery("");}}}} placeholder={t("Search name or scan barcode")}/></div>
      {loading?<div className="empty-state">Loading catalogue…</div>:error&&!products.length?<div className="empty-state">{error}</div>:<div className="pos-product-grid">{visible.map(p=><button key={p.id} className="pos-product" onClick={()=>add(p)}>{p.imageUrl?<img className="pos-product-image" src={p.imageUrl} alt="" loading="lazy"/>:<span className="pos-product-icon">▦</span>}<b>{p.name}</b><small>{p.sku} · {p.type==="SERVICE"?"Service":p.stock+" available"}</small><strong>{money(p.price)}</strong></button>)}{visible.length===0&&<div className="empty-state">No available products found.</div>}</div>}
    </section><aside className="cart-panel"><div className="cart-heading"><div><h3>{t("Current bill")}</h3><p>{cart.reduce((s,x)=>s+x.quantity,0)} items</p></div><ShoppingCart size={19}/></div>
      <div className="cart-lines">{cart.map(line=><div className="cart-line" key={line.product.id}><div className="cart-line-name"><b>{line.product.name}</b><small>{money(line.product.price)} each</small></div><div className="qty-control"><button onClick={()=>change(line.product.id,-1)} aria-label="Decrease"><Minus size={12}/></button><span>{line.quantity}</span><button onClick={()=>change(line.product.id,1)} disabled={line.product.type!=="SERVICE"&&line.quantity>=line.product.stock} aria-label="Increase"><Plus size={12}/></button></div><b className="line-total">{money(fmt(Math.round(Number(line.product.price)*1000)*line.quantity))}</b><button className="remove-line" onClick={()=>setCart(old=>old.filter(x=>x.product.id!==line.product.id))} aria-label="Remove"><Trash2 size={14}/></button></div>)}
      {!cart.length&&<div className="cart-empty"><ShoppingCart size={25}/><b>{t("Your bill is empty")}</b><p>{t("Select products to start a sale.")}</p></div>}</div>
      <div className="cart-summary"><div><span>Subtotal</span><b>{money(fmt(subtotal))}</b></div><div><span>{t("VAT")} ({vatRate}%)</span><b>{money(fmt(vat))}</b></div><div className="cart-total"><span>{t("Total due")}</span><strong>{money(fmt(subtotal+vat))}</strong></div>
      <label className="payment-label">{t("Sales location")}<select required value={locationId} onChange={e=>{setCart([]);void load(e.target.value);}}>{locations.map(l=><option key={l.id} value={l.id}>{l.name}{l.isDefault?" · Default":""}</option>)}</select></label><label className="payment-label">{t("Customer (optional)")}<select value={customerId} onChange={e=>setCustomerId(e.target.value)}><option value="">Walk-in customer</option>{customers.map(c=><option key={c.id} value={c.id}>{c.name}{c.email?" · "+c.email:""}</option>)}</select></label><label className="payment-label">{t("Payment method")}<select value={paymentMethod} onChange={e=>setPaymentMethod(e.target.value)}><option value="CASH">{t("Cash")}</option><option value="CARD">{t("Card / POS terminal")}</option><option value="BANK_TRANSFER">{t("Bank transfer")}</option><option value="SPLIT">{t("Split payment")}</option></select></label>{paymentMethod==="SPLIT"&&<div className="split-tenders"><b>{t("Split payment breakdown")}</b>{splitTenders.map((t,i)=><div className="split-tender" key={i}><select value={t.method} onChange={e=>setSplitTenders(old=>old.map((v,j)=>j===i?{...v,method:e.target.value as TenderMethod}:v))}><option value="CASH">Cash</option><option value="CARD">Card</option><option value="BANK_TRANSFER">Bank transfer</option></select><input type="number" min="0.001" step="0.001" placeholder="Amount" value={t.amount} onChange={e=>setSplitTenders(old=>old.map((v,j)=>j===i?{...v,amount:e.target.value}:v))}/></div>)}<button type="button" className="secondary" onClick={()=>setSplitTenders(old=>old.length<3?[...old,{method:"BANK_TRANSFER",amount:""}]:old)} disabled={splitTenders.length>=3}>{t("Add another tender")}</button><small>Remaining: {money(fmt(subtotal+vat-splitTenders.reduce((n,t)=>n+Math.round(Number(t.amount||0)*1000),0)))}</small></div>}
      <button className="primary checkout-button" disabled={!cart.length||busy||(paymentMethod==="SPLIT"&&(splitTenders.some(t=>!t.amount||Number(t.amount)<=0)||Math.round(splitTenders.reduce((n,t)=>n+Number(t.amount),0)*1000)!==subtotal+vat))} onClick={()=>void checkout()}>{busy?"Processing…":"Complete sale · "+money(fmt(subtotal+vat))}</button>
      <small className="checkout-note">Totals and stock deductions are verified on the server.</small></div>
    </aside></div>
  </section>;
}
