import React, { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import AdminDashboard from "./Components/AdminDashboard";
import { supabase } from "./lib/supabase";
import "./Styles/modern.css";
import "./Styles/auth.css";
import "./Styles/admin.css";

const money = (value) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value || 0));

function useProducts() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    supabase.from("products").select("id,name,description,category,price,image_url,is_featured,stock,is_active,created_at").eq("is_active", true).order("is_featured", {ascending:false}).order("created_at", {ascending:false})
      .then(({data,error:queryError}) => {
        if (!active) return;
        if (queryError) { setError("The catalogue is temporarily unavailable."); return; }
        setProducts((data || []).map(p => ({...p,id:p.id,title:p.name,image:p.image_url||"",rating:null})));
      })
      .catch(() => { if (active) setError("We couldn't load the catalogue. Please try again."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);
  return { products, loading, error };
}

function Header({ cartCount, search, setSearch }) {
  return <>
    <div className="announcement">Complimentary shipping on orders over CA$75 <span>•</span> Thoughtfully selected essentials</div>
    <header className="site-header">
      <Link className="wordmark" to="/">OS<span>.</span> STORE<small>THE EVERYDAY EDIT</small></Link>
      <nav>
        <NavLink to="/" end>Home</NavLink>
        <a href="/#shop">Shop</a>
        <NavLink to="/categories">Categories</NavLink>
        <NavLink to="/account">Account</NavLink>
        <NavLink to="/admin">Admin</NavLink>
      </nav>
      <div className="header-actions">
        <label className="search-box"><span>⌕</span><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search products" aria-label="Search products"/></label>
        <Link className="cart-link" to="/cart">Bag <b>{cartCount}</b></Link>
      </div>
    </header>
  </>;
}

function ProductCard({ product, add }) {
  const [imageFailed, setImageFailed] = useState(false);
  const soldOut = Number(product.stock) <= 0;
  return <article className={"product-card" + (soldOut ? " is-sold-out" : "")}>
    <Link to={"/products/" + product.id} className="product-image">
      {product.image && !imageFailed ? <img src={product.image} alt={product.title} loading="lazy" onError={() => setImageFailed(true)}/> : <span className="product-image-fallback" aria-label="Product image unavailable">OS.</span>}
      <span className="quick-view">Discover</span>
      {soldOut && <span className="product-stock-badge">Sold out</span>}
    </Link>
    <div className="product-meta"><span>{product.category || "Collection"}</span><span>{soldOut ? "Unavailable" : Number(product.stock) <= 5 ? "Low stock" : "In stock"}</span></div>
    <Link className="product-title" to={"/products/" + product.id}>{product.title}</Link>
    <div className="product-bottom"><strong>{money(product.price)}</strong><button disabled={soldOut} onClick={() => add(product)} aria-label={"Add " + product.title + " to bag"}>{soldOut ? "—" : "＋"}</button></div>
  </article>;
}

function Home({ products, loading, error, add, search }) {
  const featured = products.slice(0, 4);
  const filtered = products.filter(p => p.title.toLowerCase().includes(search.toLowerCase()) || p.category.toLowerCase().includes(search.toLowerCase()));
  return <main>
    <section className="hero">
      <div className="hero-copy"><p className="eyebrow">A MORE CONSIDERED WAY TO SHOP</p><h1>Find your<br/><em>everyday</em> favorite.</h1><p className="hero-description">A curated collection of pieces made to bring a little more intention to the everyday.</p><a className="button-dark" href="#shop">Explore the collection <span>↗</span></a><div className="hero-note"><span>01 / 03</span><i/> New season, new perspective</div></div>
      <div className="hero-visual"><img src="https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=1400&q=85" alt="Minimal modern boutique interior"/><div className="image-caption">THE EVERYDAY EDIT <span>EST. 2025</span></div></div>
      <div className="hero-side">OBJECTS · STYLE · LIVING</div>
    </section>
    <section className="benefits"><div><b>✳</b><span>Curated with care</span></div><div><b>↗</b><span>Easy, secure shopping</span></div><div><b>◷</b><span>Here for the everyday</span></div></section>
    <section className="shop-section" id="shop"><div className="section-heading"><div><p className="eyebrow">THE COLLECTION</p><h2>{search ? "Search results" : "Pieces worth keeping."}</h2></div><Link to="/categories" className="text-link">Shop all categories ↗</Link></div>
      {error && <p className="notice">{error}</p>}
      {loading ? <div className="loading">Curating your collection<span>…</span></div> : <div className="product-grid">{(search ? filtered : featured).map(p => <ProductCard key={p.id} product={p} add={add}/>)}</div>}
      {!loading && search && filtered.length === 0 && <p className="empty-state">No products match that search. Try another term.</p>}
      {!search && <div className="center-action"><Link className="button-outline" to="/categories">Discover all products</Link></div>}
    </section>
    <section className="editorial"><div className="editorial-image"><img src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85" alt="Carefully curated everyday style"/></div><div className="editorial-copy"><p className="eyebrow">LESS, BUT BETTER</p><h2>Good things.<br/><em>Good choices.</em></h2><p>We believe shopping should feel simple. Explore a thoughtful mix of essentials, useful finds and little things that make a difference.</p><Link className="text-link" to="/categories">Find your next favorite ↗</Link></div></section>
    <Footer/>
  </main>;
}

function Catalog({ products, loading, add, search }) {
  const [category, setCategory] = useState("all");
  const [sort, setSort] = useState("featured");
  const [availability, setAvailability] = useState("all");
  const categories = ["all", ...Array.from(new Set(products.map(p => (p.category || "Uncategorized").trim()).filter(Boolean))).sort((a,b)=>a.localeCompare(b))];
  const query = search.trim().toLowerCase();
  const list = useMemo(() => products.filter(p => {
    const matchesCategory = category === "all" || (p.category || "Uncategorized").trim() === category;
    const searchable = [p.title, p.description, p.category].filter(Boolean).join(" ").toLowerCase();
    const matchesSearch = !query || searchable.includes(query);
    const matchesAvailability = availability === "all" || (availability === "in" ? Number(p.stock) > 0 : Number(p.stock) <= 0);
    return matchesCategory && matchesSearch && matchesAvailability;
  }).sort((a,b) => sort === "low" ? Number(a.price)-Number(b.price) : sort === "high" ? Number(b.price)-Number(a.price) : sort === "name" ? a.title.localeCompare(b.title) : Number(Boolean(b.is_featured))-Number(Boolean(a.is_featured))), [products, category, sort, availability, query]);
  return <main className="catalog-page"><p className="eyebrow">EXPLORE THE EDIT</p><h1>Shop the collection<span>.</span></h1>
    <div className="catalog-tools"><div className="category-pills">{categories.map(c => <button key={c} className={category===c?"selected":""} onClick={()=>setCategory(c)}>{c === "all" ? "All products" : c}</button>)}</div>
      <div className="catalog-selects"><select value={availability} onChange={e=>setAvailability(e.target.value)} aria-label="Filter by availability"><option value="all">All availability</option><option value="in">In stock</option><option value="out">Sold out</option></select><select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort products"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name: A to Z</option></select></div>
    </div>
    {loading ? <div className="loading">Loading collection…</div> : <><p className="result-count">{list.length} {list.length === 1 ? "piece" : "pieces"} to discover</p><div className="product-grid">{list.map(p=><ProductCard key={p.id} product={p} add={add}/>)}</div>{!list.length && <p className="empty-state">No products match these filters. Try another category or search term.</p>}</>}<Footer/></main>;
}

function Detail({ products, add }) {
  const { id } = useParams(); const navigate = useNavigate();
  const [imageFailed, setImageFailed] = useState(false);
  const product = products.find(p => String(p.id) === id);
  if (!product) return <main className="loading">Loading product…</main>;
  const related = products.filter(p => p.id !== product.id && p.category && p.category === product.category).slice(0, 4);
  const soldOut = Number(product.stock) <= 0;
  return <main className="detail-page">
    <button className="back-link" onClick={()=>navigate(-1)}>← Back to collection</button>
    <div className="detail-layout"><div className="detail-image">{product.image && !imageFailed ? <img src={product.image} alt={product.title} onError={()=>setImageFailed(true)}/> : <span className="detail-image-fallback">OS.</span>}</div>
      <div className="detail-info"><p className="eyebrow">{product.category || "THE EVERYDAY EDIT"}</p><h1>{product.title}</h1>
        <p className="detail-stock">{soldOut ? "Currently unavailable" : Number(product.stock) <= 5 ? `Only ${product.stock} left in stock` : "In stock and ready to ship"}</p>
        <strong className="detail-price">{money(product.price)}</strong><p>{product.description || "A thoughtful find selected for everyday living."}</p>
        <button className="button-dark full" disabled={soldOut} onClick={()=>add(product)}>{soldOut ? "Sold out" : "Add to bag"} <span>＋</span></button>
        <div className="detail-perks"><span>✓ Canadian-dollar pricing</span><span>✓ Shipping details collected at checkout</span><span>✓ PayPal payment coming soon</span></div>
      </div></div>
    {related.length > 0 && <section className="related-section"><div className="section-heading"><div><p className="eyebrow">YOU MAY ALSO LIKE</p><h2>More from this collection.</h2></div></div><div className="product-grid">{related.map(p=><ProductCard key={p.id} product={p} add={add}/>)}</div></section>}
    <Footer/></main>;
}

function Cart({ items, update, remove }) {
 const subtotal = items.reduce((sum, item)=>sum+item.price*item.quantity,0);
 const shipping = subtotal >= 75 ? 0 : 9.95;
 return <main className="cart-page"><p className="eyebrow">YOUR SELECTION</p><h1>Your shopping bag<span>.</span></h1>
 {!items.length ? <div className="empty-cart"><div>◌</div><h2>Your bag is taking a break.</h2><p>Discover something you'll love.</p><Link className="button-dark" to="/categories">Explore the collection ↗</Link></div> :
 <div className="cart-layout"><div className="cart-list">{items.map(item=><article className="cart-row" key={item.id}>
   {item.image ? <img src={item.image} alt={item.title} onError={e=>{e.currentTarget.style.visibility="hidden"}}/> : <div className="cart-image-fallback">OS.</div>}
   <div className="cart-product"><span>{item.category}</span><h3>{item.title}</h3><strong>{money(item.price)}</strong><small className="cart-stock">{item.stock} available</small><button onClick={()=>remove(item.id)}>Remove</button></div>
   <div className="quantity"><button aria-label="Decrease quantity" onClick={()=>update(item.id,Math.max(1,item.quantity-1))} disabled={item.quantity<=1}>−</button><span>{item.quantity}</span><button aria-label="Increase quantity" onClick={()=>update(item.id,item.quantity+1)} disabled={item.quantity>=Number(item.stock)}>＋</button></div><b>{money(item.price*item.quantity)}</b>
 </article>)}</div>
 <aside className="order-summary"><p className="eyebrow">SUMMARY</p><h2>Order details</h2><div><span>Subtotal</span><b>{money(subtotal)}</b></div><div><span>Shipping</span><b>{shipping===0 ? "Complimentary" : money(shipping)}</b></div><p className="shipping-progress">{subtotal>=75 ? "You've unlocked complimentary shipping." : `Add ${money(75-subtotal)} more for complimentary shipping.`}</p><div className="summary-total"><span>Estimated total</span><strong>{money(subtotal+shipping)}</strong></div><Link className="button-dark full checkout-link" to="/checkout">Continue to checkout ↗</Link><small>PayPal will be enabled after payment account setup.</small></aside></div>}
 <Footer/></main>;
}

function Checkout({ items, session, onOrderCreated }) {
 const [form,setForm]=useState({name:"",email:"",phone:"",address:"",unit:"",city:"",province:"",postal:"",country:"Canada"});
 const [busy,setBusy]=useState(false);\n const [message,setMessage]=useState("");\n const [order,setOrder]=useState(null);
 const subtotal=items.reduce((sum,item)=>sum+item.price*item.quantity,0);
 const shipping=subtotal>=75?0:9.95;
 const change=e=>setForm(current=>({...current,[e.target.name]:e.target.value}));
 const submit=async e=>{e.preventDefault();setBusy(true);setMessage("");try{if(!session?.user?.id)throw new Error("Please sign in before placing an order.");const payload=items.map(item=>({product_id:item.id,quantity:item.quantity}));const {data,error}=await supabase.rpc("create_store_order",{p_items:payload,p_shipping:form});if(error)throw error;setOrder(data);onOrderCreated?.();}catch(error){setMessage(error.message||"Unable to create your order. Please try again.");}finally{setBusy(false);}};
 if(order) return <main className="checkout-page"><p className="eyebrow">ORDER RECEIVED</p><h1>Thank you<span>.</span></h1><section className="order-confirmation"><h2>Your order is recorded.</h2><p>Order reference: <strong>{order.order_id}</strong></p><p>Total: <strong>{money(order.total)}</strong> CAD</p><p>Payment status: <strong>Unpaid</strong>. PayPal has not been charged or connected yet.</p><Link className="button-dark" to="/account">Go to my account ↗</Link></section><Footer/></main>;\n if(!items.length) return <main className="checkout-page"><h1>Your bag is empty.</h1><Link className="button-dark" to="/categories">Explore the collection ↗</Link><Footer/></main>;
 return <main className="checkout-page"><p className="eyebrow">ALMOST YOURS</p><h1>Delivery details<span>.</span></h1><div className="checkout-layout">
 <form className="checkout-form" onSubmit={submit}><h2>Where should we send your order?</h2>{!session && <p className="checkout-warning">Please <Link to="/account">sign in or create an account</Link> before placing your order.</p> }<div className="checkout-fields">
 <label>Full name<input name="name" required value={form.name} onChange={change}/></label><label>Email address<input name="email" type="email" required value={form.email} onChange={change}/></label><label>Phone number<input name="phone" type="tel" required value={form.phone} onChange={change}/></label><label>Street address<input name="address" required value={form.address} onChange={change}/></label><label>Apartment, suite (optional)<input name="unit" value={form.unit} onChange={change}/></label><label>City<input name="city" required value={form.city} onChange={change}/></label><label>Province / territory<input name="province" required value={form.province} onChange={change}/></label><label>Postal code<input name="postal" required value={form.postal} onChange={change}/></label><label>Country<input name="country" value={form.country} readOnly/></label></div>
 <div className="checkout-payment-note"><strong>Payment method: PayPal</strong><p>PayPal checkout is not active yet. We are collecting no payment details on this page.</p></div>
 {message&&<p className="checkout-warning" role="alert">{message}</p>}<button className="button-dark full" type="submit" disabled={busy||!session}>{busy?"Creating your order…":"Place order (payment due later)"}</button><p className="checkout-warning">This creates an unpaid order and reserves stock. No payment is collected until PayPal is integrated.</p>
 </form><aside className="order-summary"><p className="eyebrow">YOUR ORDER</p><h2>Order summary</h2>{items.map(item=><div key={item.id}><span>{item.title} × {item.quantity}</span><b>{money(item.price*item.quantity)}</b></div>)}<div><span>Shipping</span><b>{shipping===0?"Complimentary":money(shipping)}</b></div><div className="summary-total"><span>Estimated total</span><strong>{money(subtotal+shipping)}</strong></div><small>All prices are in Canadian dollars.</small></aside>
 </div><Footer/></main>;
}

function Footer(){return <footer className="footer"><Link className="wordmark" to="/">OS<span>.</span> STORE<small>THE EVERYDAY EDIT</small></Link><p>Thoughtful finds for everyday living.</p><span>© {new Date().getFullYear()} O'Sullivan Store</span></footer>}

function AccountPage({session,onSession}) {
 const [email,setEmail]=useState(""); const [password,setPassword]=useState(""); const [fullName,setFullName]=useState(""); const [mode,setMode]=useState("signin"); const [message,setMessage]=useState(""); const [busy,setBusy]=useState(false);
 const submit=async(e)=>{e.preventDefault();setBusy(true);setMessage("");try{const result=mode==="signup"?await supabase.auth.signUp({email,password,options:{data:{full_name:fullName}}}):await supabase.auth.signInWithPassword({email,password});if(result.error)throw result.error;if(result.data.session)onSession(result.data.session);else setMessage("Check your email to confirm your account.");}catch(err){setMessage(err.message||"Unable to authenticate.");}finally{setBusy(false)}};
 const signOut=async()=>{await supabase.auth.signOut();onSession(null)};
 return <main className="catalog-page"><p className="eyebrow">YOUR O'SULLIVAN ACCOUNT</p><h1>{session?"Welcome back.":"Your account."}</h1>{session?<section className="order-summary" style={{maxWidth:520}}><p>Signed in as <strong>{session.user.email}</strong></p><p className="notice">{session.user.app_metadata?.role==="admin"?"Administrator access detected. Your store management dashboard is ready.":"Your customer account is active."}</p><button className="button-dark" onClick={signOut}>Sign out ↗</button></section>:<form onSubmit={submit} className="order-summary" style={{maxWidth:520}}>{mode==="signup"&&<label className="auth-field">Full name<input required value={fullName} onChange={e=>setFullName(e.target.value)} /></label>}<label className="auth-field">Email<input required type="email" value={email} onChange={e=>setEmail(e.target.value)} /></label><label className="auth-field">Password<input required minLength="8" type="password" value={password} onChange={e=>setPassword(e.target.value)} /></label>{message&&<p className="notice">{message}</p>}<button className="button-dark full" disabled={busy}>{busy?"Please wait…":mode==="signup"?"Create account":"Sign in"}</button><button type="button" className="text-link auth-toggle" onClick={()=>{setMode(mode==="signup"?"signin":"signup");setMessage("")}}>{mode==="signup"?"Already have an account? Sign in":"New here? Create an account"}</button></form>}<Footer/></main>;
}

function StoreApp() {
 const {products,loading,error}=useProducts();
 const [items,setItems]=useState(()=>{try{return JSON.parse(localStorage.getItem("os-store-bag")||"[]")}catch{return[]}});
 const [search,setSearch]=useState("");
 const [session,setSession]=useState(null);
 useEffect(()=>{supabase.auth.getSession().then(({data})=>setSession(data.session));const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,nextSession)=>setSession(nextSession));return()=>subscription.unsubscribe()},[]);
 useEffect(()=>{localStorage.setItem("os-store-bag",JSON.stringify(items))},[items]);
 const add=product=>{const stock=Number(product.stock)||0;if(stock<=0)return;setItems(prev=>{const found=prev.find(i=>i.id===product.id);if(found&&found.quantity>=stock)return prev;return found?prev.map(i=>i.id===product.id?{...i,quantity:i.quantity+1,stock}:i):[...prev,{...product,stock,quantity:1}]})};
 const update=(id,quantity)=>setItems(prev=>prev.map(i=>i.id===id?{...i,quantity:Math.min(Math.max(1,quantity),Number(i.stock)||1)}:i));
 const remove=id=>setItems(prev=>prev.filter(i=>i.id!==id));
 const count=items.reduce((sum,i)=>sum+i.quantity,0);
 return <BrowserRouter><div className="store-shell"><Header cartCount={count} search={search} setSearch={setSearch}/><Routes><Route path="/" element={<Home products={products} loading={loading} error={error} add={add} search={search}/>}/><Route path="/products" element={<Catalog products={products} loading={loading} add={add} search={search}/>}/><Route path="/categories" element={<Catalog products={products} loading={loading} add={add} search={search}/>}/><Route path="/products/:id" element={<Detail products={products} add={add}/>}/><Route path="/cart" element={<Cart items={items} update={update} remove={remove}/>}/><Route path="/checkout" element={<Checkout items={items} session={session} onOrderCreated={()=>setItems([])}/>}/><Route path="/account" element={<AccountPage session={session} onSession={setSession}/>}/><Route path="/admin" element={<AdminDashboard session={session}/>}/><Route path="*" element={<Home products={products} loading={loading} error={error} add={add} search={search}/>}/></Routes></div></BrowserRouter>;
}
export default StoreApp;
