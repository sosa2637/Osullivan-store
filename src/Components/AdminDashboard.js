import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import "../Styles/admin.css";

const blank = { name:"", slug:"", description:"", category:"", price:"", stock:"0", image_url:"", is_active:true, is_featured:false };
const statuses = ["pending","confirmed","processing","shipped","delivered","cancelled","refunded"];
const money = value => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(Number(value || 0));
const date = value => value ? new Date(value).toLocaleString() : "—";

export default function AdminDashboard({ session }) {
  const allowed = session?.user?.app_metadata?.role === "admin";
  const [tab,setTab] = useState("overview");
  const [products,setProducts] = useState([]);
  const [orders,setOrders] = useState([]);
  const [profiles,setProfiles] = useState([]);
  const [form,setForm] = useState(blank);
  const [editing,setEditing] = useState(null);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [orderFilter,setOrderFilter] = useState("all");

  const loadAll = useCallback(async () => {
    setLoading(true); setMessage("");
    const [p,o,c] = await Promise.all([
      supabase.from("products").select("*").order("created_at",{ascending:false}),
      supabase.from("orders").select("*, order_items(*)").order("created_at",{ascending:false}),
      supabase.from("profiles").select("id,full_name,phone,created_at").order("created_at",{ascending:false})
    ]);
    const errors = [p.error,o.error,c.error].filter(Boolean);
    if (p.data) setProducts(p.data);
    if (o.data) setOrders(o.data);
    if (c.data) setProfiles(c.data);
    if (errors.length) setMessage("Some dashboard data could not be loaded: " + errors.map(e=>e.message).join(" · "));
    setLoading(false);
  },[]);

  useEffect(()=>{ if(allowed) loadAll(); else setLoading(false); },[allowed,loadAll]);

  const stats = useMemo(()=>({
    active:products.filter(p=>p.is_active).length,
    low:products.filter(p=>Number(p.stock)<5).length,
    revenue:orders.filter(o=>o.payment_status==="paid").reduce((sum,o)=>sum+Number(o.total||0),0),
    pending:orders.filter(o=>["pending","confirmed","processing"].includes(o.status)).length
  }),[products,orders]);

  const change = e => setForm(current=>({...current,[e.target.name]:e.target.type==="checkbox"?e.target.checked:e.target.value}));
  const saveProduct = async e => {
    e.preventDefault(); setBusy(true); setMessage("");
    const slug = form.slug.trim() || form.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
    const payload = {...form,slug,price:Number(form.price),stock:Number(form.stock)};
    const result = editing ? await supabase.from("products").update(payload).eq("id",editing) : await supabase.from("products").insert(payload);
    if(result.error) setMessage(result.error.message);
    else { setMessage(editing?"Product updated successfully.":"Product created successfully."); setForm(blank); setEditing(null); await loadAll(); }
    setBusy(false);
  };
  const editProduct = p => { setEditing(p.id); setForm({name:p.name,slug:p.slug,description:p.description||"",category:p.category,price:String(p.price),stock:String(p.stock),image_url:p.image_url||"",is_active:p.is_active,is_featured:p.is_featured}); setTab("products"); window.scrollTo({top:0,behavior:"smooth"}); };
  const deleteProduct = async id => {
    if(!window.confirm("Delete this product? This cannot be undone.")) return;
    const {error}=await supabase.from("products").delete().eq("id",id);
    setMessage(error?error.message:"Product deleted."); if(!error) await loadAll();
  };
  const updateOrderStatus = async (id,status) => {
    setBusy(true); setMessage("");
    const {error}=await supabase.from("orders").update({status}).eq("id",id);
    setMessage(error?"Unable to update order: "+error.message:"Order status updated.");
    if(!error) await loadAll();
    setBusy(false);
  };

  if(!allowed) return <main className="catalog-page"><p className="eyebrow">STORE MANAGEMENT</p><h1>Admin access required.</h1><p className="admin-help">Sign in with an account that has the trusted administrator role.</p><Link className="button-dark" to="/account">Go to account ↗</Link></main>;

  const visibleOrders = orderFilter==="all" ? orders : orders.filter(o=>o.status===orderFilter);
  const emailByUser = new Map();
  orders.forEach(o=>{ if(o.user_id && o.shipping_email) emailByUser.set(o.user_id,o.shipping_email); });

  return <main className="admin-page">
    <div className="admin-heading"><div><p className="eyebrow">O'SULLIVAN STORE / MANAGEMENT</p><h1>Store dashboard<span>.</span></h1><p>Welcome, {session.user.email}. Manage your store operations.</p></div><button className="button-outline" onClick={loadAll} disabled={loading}>Refresh ↻</button></div>
    <nav className="admin-tabs" aria-label="Admin sections">
      {[["overview","Overview"],["products","Products"],["orders","Orders"],["customers","Customers"]].map(([key,label])=><button key={key} className={tab===key?"active":""} onClick={()=>setTab(key)}>{label}{key==="orders"&&orders.length>0?<span>{orders.length}</span>:null}</button>)}
    </nav>
    {message&&<p className="admin-message admin-global-message" role="status">{message}</p>}
    {loading?<div className="admin-loading">Loading store data…</div>:<>
      {tab==="overview"&&<section className="admin-overview">
        <div className="admin-stats"><div><span>Total products</span><strong>{products.length}</strong></div><div><span>Active products</span><strong>{stats.active}</strong></div><div><span>Orders to process</span><strong>{stats.pending}</strong></div><div><span>Paid revenue</span><strong>{money(stats.revenue)}</strong></div></div>
        <div className="admin-overview-grid"><section className="admin-panel"><div className="admin-panel-title"><div><p className="eyebrow">LATEST ACTIVITY</p><h2>Recent orders</h2></div><button className="admin-inline-link" onClick={()=>setTab("orders")}>View all ↗</button></div>{orders.length===0?<p className="admin-empty">No orders yet. Customer orders will appear here after checkout is connected.</p>:orders.slice(0,5).map(o=><div className="admin-order-line" key={o.id}><div><strong>#{o.id.slice(0,8).toUpperCase()}</strong><small>{o.shipping_name} · {date(o.created_at)}</small></div><div><b>{money(o.total)}</b><small>{o.status}</small></div></div>)}</section>
        <section className="admin-panel"><p className="eyebrow">INVENTORY ALERTS</p><h2>Stock to watch</h2>{products.filter(p=>Number(p.stock)<5).length===0?<p className="admin-empty">No low-stock alerts.</p>:products.filter(p=>Number(p.stock)<5).slice(0,6).map(p=><div className="admin-order-line" key={p.id}><strong>{p.name}</strong><span className="admin-stock-alert">{p.stock} left</span></div>)}</section></div>
      </section>}
      {tab==="products"&&<div className="admin-layout">
        <form className="admin-form" onSubmit={saveProduct}><p className="eyebrow">{editing?"EDIT PRODUCT":"PRODUCT CATALOGUE"}</p><h2>{editing?"Update product":"Add a product"}</h2>
          <label>Name<input name="name" required value={form.name} onChange={change}/></label><label>Slug<input name="slug" value={form.slug} onChange={change} placeholder="Generated from name if empty"/></label><label>Category<input name="category" required value={form.category} onChange={change}/></label><label>Price (USD)<input name="price" type="number" min="0" step="0.01" required value={form.price} onChange={change}/></label><label>Stock quantity<input name="stock" type="number" min="0" step="1" required value={form.stock} onChange={change}/></label><label>Image URL<input name="image_url" type="url" value={form.image_url} onChange={change}/></label><label>Description<textarea name="description" rows="4" value={form.description} onChange={change}/></label>
          <div className="admin-checks"><label><input type="checkbox" name="is_active" checked={form.is_active} onChange={change}/> Active</label><label><input type="checkbox" name="is_featured" checked={form.is_featured} onChange={change}/> Featured</label></div>
          <button className="button-dark full" disabled={busy}>{busy?"Saving…":editing?"Save changes":"Create product"}</button>{editing&&<button type="button" className="admin-cancel" onClick={()=>{setEditing(null);setForm(blank)}}>Cancel edit</button>}
        </form>
        <section className="admin-products"><div className="admin-products-title"><div><p className="eyebrow">INVENTORY</p><h2>Products</h2></div><span>{products.length} total</span></div>
          {products.length===0?<p className="admin-empty">No products yet. Add your first product using the form.</p>:products.map(p=><article className="admin-product" key={p.id}><div className="admin-thumb">{p.image_url?<img src={p.image_url} alt=""/>:<span>OS.</span>}</div><div className="admin-product-info"><strong>{p.name}</strong><span>{p.category} · {money(p.price)} · Stock: {p.stock}</span><small>{p.is_active?"Active":"Hidden"}{p.is_featured?" · Featured":""}</small></div><div className="admin-actions"><button onClick={()=>editProduct(p)}>Edit</button><button onClick={()=>deleteProduct(p.id)}>Delete</button></div></article>)}
        </section>
      </div>}
      {tab==="orders"&&<section className="admin-panel"><div className="admin-panel-title"><div><p className="eyebrow">SALES</p><h2>Order management</h2></div><select value={orderFilter} onChange={e=>setOrderFilter(e.target.value)} aria-label="Filter orders"><option value="all">All statuses</option>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></div>
        {visibleOrders.length===0?<p className="admin-empty">No orders found. Orders will appear once the secure checkout flow is implemented.</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead><tbody>{visibleOrders.map(o=><tr key={o.id}><td>#{o.id.slice(0,8).toUpperCase()}</td><td>{o.shipping_name}<small>{o.shipping_email}</small></td><td>{date(o.created_at)}</td><td>{(o.order_items||[]).reduce((n,i)=>n+Number(i.quantity||0),0)}</td><td>{money(o.total)}</td><td><span className={"admin-status "+(o.payment_status||"")}>{o.payment_status||"unpaid"}</span></td><td><select value={o.status} disabled={busy} onChange={e=>updateOrderStatus(o.id,e.target.value)} aria-label={"Change status for order "+o.id}>{statuses.map(s=><option key={s} value={s}>{s}</option>)}</select></td></tr>)}</tbody></table></div>}
      </section>}
      {tab==="customers"&&<section className="admin-panel"><div className="admin-panel-title"><div><p className="eyebrow">CUSTOMER RELATIONSHIPS</p><h2>Customers</h2></div><span>{profiles.length} registered</span></div>
        {profiles.length===0?<p className="admin-empty">No customer profiles found yet.</p>:<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Customer</th><th>Email from orders</th><th>Phone</th><th>Registered</th><th>Orders</th><th>Lifetime spend</th></tr></thead><tbody>{profiles.map(p=>{const customerOrders=orders.filter(o=>o.user_id===p.id);const spent=customerOrders.filter(o=>o.payment_status==="paid").reduce((n,o)=>n+Number(o.total||0),0);return <tr key={p.id}><td>{p.full_name||"Customer"}</td><td>{emailByUser.get(p.id)||"No order yet"}</td><td>{p.phone||"—"}</td><td>{date(p.created_at)}</td><td>{customerOrders.length}</td><td>{money(spent)}</td></tr>})}</tbody></table></div>}
      </section>}
    </>}
  </main>;
}
