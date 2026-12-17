// @ts-nocheck
/* INVOICEEASY APPLICATION */
"use strict";
const STORAGE_KEY="invoiceeasy_v1";
const defaultData={business:{name:"",owner:"",email:"",phone:"",address:"",currency:"NGN",logo:""},customers:[],products:[],invoices:[],quotations:[]};
let data=loadData(),currentDocumentType="invoice",toastTimer;

function loadData(){
  try{
    const saved=localStorage.getItem(STORAGE_KEY);
    if(!saved)return structuredClone(defaultData);
    const parsed=JSON.parse(saved);
    return {...structuredClone(defaultData),...parsed,business:{...defaultData.business,...(parsed.business||{})},customers:Array.isArray(parsed.customers)?parsed.customers:[],products:Array.isArray(parsed.products)?parsed.products:[],invoices:Array.isArray(parsed.invoices)?parsed.invoices:[],quotations:Array.isArray(parsed.quotations)?parsed.quotations:[]};
  }catch(error){console.error("Unable to load saved data:",error);alert("Your saved data could not be loaded. Check browser storage.");return structuredClone(defaultData);}
}
function saveData(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(data));return true;}catch(error){console.error(error);showToast("Unable to save. Check browser storage.");return false;}}
function makeId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,8);}
function escapeHTML(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[char]));}
function money(amount){try{return new Intl.NumberFormat("en",{style:"currency",currency:data.business.currency||"NGN",maximumFractionDigits:2}).format(Number(amount)||0);}catch{return Number(amount||0).toFixed(2);}}
function today(){const d=new Date(),offset=d.getTimezoneOffset();return new Date(d.getTime()-offset*60000).toISOString().slice(0,10);}
function formatDate(value){if(!value)return "—";const d=new Date(value+"T00:00:00");return Number.isNaN(d.getTime())?"—":d.toLocaleDateString();}
function showToast(message){const toast=document.getElementById("toast");if(!toast)return;toast.textContent=message;toast.classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove("show"),2800);}
function documentPrefix(type){return {invoice:"INV",quotation:"QUO",receipt:"REC"}[type]||"DOC";}
function nextNumber(type){const prefix=documentPrefix(type),records=type==="quotation"?data.quotations:data.invoices;const highest=records.reduce((max,r)=>{const m=String(r.number||"").match(new RegExp("^"+prefix+"-(\\d+)$"));return m?Math.max(max,Number(m[1])):max;},0);return `${prefix}-${String(highest+1).padStart(4,"0")}`;}
function getStatus(total,paid){if(total<=0||paid<=0)return "Unpaid";if(paid>=total)return "Paid";return "Partially Paid";}
function statusClass(status){return status==="Paid"?"paid":status==="Partially Paid"?"partial":"unpaid";}
function statusBadge(status){return `<span class="status ${statusClass(status)}">${escapeHTML(status)}</span>`;}
function findCustomer(id){return data.customers.find(c=>c.id===id);}

const pageTitles={dashboard:"Dashboard",invoices:"Invoices",quotations:"Quotations",customers:"Customers",products:"Products & Services",receipts:"Receipts",business:"Business Profile",data:"Data Backup",upgrade:"Plans & Pricing"};
function navigate(page){
  const target=document.getElementById(page);if(!target)return;
  document.querySelectorAll(".page").forEach(s=>s.classList.remove("active"));target.classList.add("active");
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
  document.getElementById("pageHeading").textContent=pageTitles[page]||"InvoiceEasy";
  document.getElementById("sidebar").classList.remove("open");renderAll();window.scrollTo({top:0,behavior:"smooth"});
}
document.addEventListener("click",event=>{
  const pageButton=event.target.closest("[data-page]");
  if(pageButton){navigate(pageButton.dataset.page);return;}
  const actionButton=event.target.closest("[data-action]");
  if(actionButton){const action=actionButton.dataset.action;if(action==="new-invoice")openDocument("invoice");if(action==="new-quotation")openDocument("quotation");if(action==="new-customer")openCustomerForm();if(action==="new-product")openProductForm();}
});
document.getElementById("menuButton").addEventListener("click",()=>document.getElementById("sidebar").classList.toggle("open"));

const modal=document.getElementById("modalOverlay"),modalTitle=document.getElementById("modalTitle"),modalBody=document.getElementById("modalBody");
function openModal(title,content){modalTitle.textContent=title;modalBody.innerHTML=content;modal.classList.add("show");}
function closeModal(){modal.classList.remove("show");modalBody.innerHTML="";}
document.getElementById("closeModal").addEventListener("click",closeModal);
modal.addEventListener("click",event=>{if(event.target===modal)closeModal();});

function renderDashboard(){
  const invoiced=data.invoices.reduce((s,i)=>s+Number(i.total||0),0),received=data.invoices.reduce((s,i)=>s+Number(i.paid||0),0),outstanding=data.invoices.reduce((s,i)=>s+Math.max(0,Number(i.total||0)-Number(i.paid||0)),0);
  document.getElementById("totalInvoiced").textContent=money(invoiced);document.getElementById("totalReceived").textContent=money(received);document.getElementById("totalOutstanding").textContent=money(outstanding);document.getElementById("totalCustomers").textContent=data.customers.length;
  const recent=[...data.invoices].sort((a,b)=>b.createdAt-a.createdAt).slice(0,5),container=document.getElementById("recentInvoices");
  if(!recent.length){container.innerHTML='<div class="empty-state">No invoices created yet.<br>Create your first invoice to get started.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>${recent.map(i=>`<tr data-record-action="view-invoice" data-id="${escapeHTML(i.id)}" style="cursor:pointer"><td><strong>${escapeHTML(i.number)}</strong></td><td>${escapeHTML(i.customerName)}</td><td>${money(i.total)}</td><td>${statusBadge(i.status)}</td></tr>`).join("")}</tbody></table>`;
}

function openDocument(type){
  currentDocumentType=type;const title=type==="invoice"?"Create Invoice":"Create Quotation",number=nextNumber(type);
  const customerOptions=data.customers.map(c=>`<option value="${escapeHTML(c.id)}">${escapeHTML(c.name)}</option>`).join("");
  const productOptions=data.products.map(p=>`<option value="${escapeHTML(p.id)}">${escapeHTML(p.name)}</option>`).join("");
  openModal(title,`<form id="documentCreationForm">
    <label>Document Number</label><input id="docNumber" value="${number}" readonly>
    <label>Issue Date</label><input id="docDate" type="date" value="${today()}" required>
    <label>Due Date</label><input id="docDueDate" type="date">
    <label>Select Saved Customer</label><select id="docCustomerSelect"><option value="">Choose customer or enter details below</option>${customerOptions}</select>
    <label>Customer Name *</label><input id="docCustomerName" required placeholder="Customer or company name">
    <label>Customer Email</label><input id="docCustomerEmail" type="email" placeholder="Email address">
    <label>Customer Phone</label><input id="docCustomerPhone" placeholder="Phone number">
    <label>Customer Address</label><textarea id="docCustomerAddress" placeholder="Customer address"></textarea>
    <div style="margin-top:22px;display:flex;justify-content:space-between;align-items:center;gap:10px"><strong>Items / Services</strong><button type="button" class="secondary-button" id="modalAddItem">+ Add item</button></div>
    <div id="modalItems"></div>
    <label>Discount (${escapeHTML(data.business.currency)})</label><input id="docDiscount" type="number" min="0" step="0.01" value="0">
    <div style="background:#f5f4ff;padding:16px;border-radius:9px;margin-top:15px">
      <div style="display:flex;justify-content:space-between;margin-bottom:10px"><span>Subtotal</span><strong id="docSubtotal">${money(0)}</strong></div>
      <div style="display:flex;justify-content:space-between;margin-bottom:10px"><span>Discount</span><strong id="docDiscountDisplay">${money(0)}</strong></div>
      <div style="display:flex;justify-content:space-between;font-size:17px"><strong>Total</strong><strong id="docTotal">${money(0)}</strong></div>
    </div>
    <label>Notes / Payment Instructions</label><textarea id="docNotes" placeholder="Thank you for your business."></textarea>
    <button class="primary-button" type="submit" style="width:100%">Save ${type}</button>
  </form>`);
  addDocumentItem(productOptions);
  document.getElementById("modalAddItem").addEventListener("click",()=>addDocumentItem(productOptions));
  document.getElementById("docCustomerSelect").addEventListener("change",event=>{const c=findCustomer(event.target.value);if(!c)return;document.getElementById("docCustomerName").value=c.name||"";document.getElementById("docCustomerEmail").value=c.email||"";document.getElementById("docCustomerPhone").value=c.phone||"";document.getElementById("docCustomerAddress").value=c.address||"";});
  document.getElementById("docDiscount").addEventListener("input",calculateDocumentTotal);
  document.getElementById("documentCreationForm").addEventListener("submit",saveDocument);
}
function addDocumentItem(productOptions=""){
  const container=document.getElementById("modalItems"),row=document.createElement("div");row.className="document-item-row";row.style.cssText="display:grid;grid-template-columns:1fr 65px 100px 32px;gap:7px;margin-top:12px;align-items:center;";
  row.innerHTML=`<div><input class="item-description" placeholder="Item description" required>${productOptions?`<select class="item-product" style="margin-top:5px"><option value="">Select saved item (optional)</option>${productOptions}</select>`:""}</div><input class="item-quantity" type="number" min="1" step="1" value="1" required><input class="item-price" type="number" min="0" step="0.01" placeholder="Price" required><button type="button" class="remove-item" aria-label="Remove item" style="border:0;background:#fff0ed;color:#d75c50;border-radius:7px;height:36px">×</button>`;
  container.appendChild(row);const description=row.querySelector(".item-description"),quantity=row.querySelector(".item-quantity"),price=row.querySelector(".item-price"),select=row.querySelector(".item-product");
  [quantity,price].forEach(input=>input.addEventListener("input",calculateDocumentTotal));
  if(select)select.addEventListener("change",()=>{const p=data.products.find(x=>x.id===select.value);if(!p)return;description.value=p.name;price.value=p.price;calculateDocumentTotal();});
  row.querySelector(".remove-item").addEventListener("click",()=>{row.remove();if(!container.children.length)addDocumentItem(productOptions);calculateDocumentTotal();});calculateDocumentTotal();
}
function getDocumentItems(){return [...document.querySelectorAll(".document-item-row")].map(row=>({description:row.querySelector(".item-description").value.trim(),quantity:Number(row.querySelector(".item-quantity").value),price:Number(row.querySelector(".item-price").value),total:Number(row.querySelector(".item-quantity").value)*Number(row.querySelector(".item-price").value)}));}
function calculateDocumentTotal(){
  const rows=[...document.querySelectorAll(".document-item-row")],subtotal=rows.reduce((sum,row)=>sum+Number(row.querySelector(".item-quantity").value||0)*Number(row.querySelector(".item-price").value||0),0),discount=Math.max(0,Number(document.getElementById("docDiscount")?.value||0)),actualDiscount=Math.min(discount,subtotal),total=subtotal-actualDiscount;
  const a=document.getElementById("docSubtotal"),b=document.getElementById("docDiscountDisplay"),c=document.getElementById("docTotal");if(a)a.textContent=money(subtotal);if(b)b.textContent=money(actualDiscount);if(c)c.textContent=money(total);return{subtotal,discount:actualDiscount,total};
}
function saveDocument(event){
  event.preventDefault();const customerName=document.getElementById("docCustomerName").value.trim();if(!customerName){showToast("Please enter a customer name.");return;}
  const items=getDocumentItems();if(!items.length||items.some(i=>!i.description||!Number.isInteger(i.quantity)||i.quantity<1||!Number.isFinite(i.price)||i.price<0)){showToast("Please check item descriptions, quantities and prices.");return;}
  const totals=calculateDocumentTotal();if(totals.total<=0){showToast("Document total must be greater than zero.");return;}
  const customer={name:customerName,email:document.getElementById("docCustomerEmail").value.trim(),phone:document.getElementById("docCustomerPhone").value.trim(),address:document.getElementById("docCustomerAddress").value.trim()},selectedCustomerId=document.getElementById("docCustomerSelect").value;
  if(!selectedCustomerId){const existing=data.customers.find(c=>c.name.toLowerCase()===customer.name.toLowerCase()&&c.email.toLowerCase()===customer.email.toLowerCase());if(!existing)data.customers.push({id:makeId(),...customer});}
  const record={id:makeId(),number:document.getElementById("docNumber").value,type:currentDocumentType,date:document.getElementById("docDate").value,dueDate:document.getElementById("docDueDate").value,customerId:selectedCustomerId||null,customerName:customer.name,customerEmail:customer.email,customerPhone:customer.phone,customerAddress:customer.address,items,subtotal:totals.subtotal,discount:totals.discount,total:totals.total,paid:0,notes:document.getElementById("docNotes").value.trim(),createdAt:Date.now()};
  if(currentDocumentType==="quotation")data.quotations.push(record);else{record.status="Unpaid";data.invoices.push(record);}
  if(!saveData())return;closeModal();renderAll();navigate(currentDocumentType==="quotation"?"quotations":"invoices");showToast(`${currentDocumentType} saved successfully!`);
}

function renderInvoices(){
  const search=(document.getElementById("invoiceSearch")?.value||"").toLowerCase(),filter=document.getElementById("invoiceFilter")?.value||"all";
  const records=data.invoices.filter(i=>(i.number.toLowerCase().includes(search)||i.customerName.toLowerCase().includes(search))&&(filter==="all"||i.status===filter)),container=document.getElementById("invoiceList");
  if(!records.length){container.innerHTML='<div class="empty-state">No invoices found.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>INVOICE</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>STATUS</th><th>ACTIONS</th></tr></thead><tbody>${records.map(i=>`<tr data-record-action="view-invoice" data-id="${escapeHTML(i.id)}" style="cursor:pointer"><td><strong>${escapeHTML(i.number)}</strong><div style="font-size:11px;color:#8992a5">Tap to view details</div></td><td>${escapeHTML(i.customerName)}</td><td>${formatDate(i.date)}</td><td>${money(i.total)}</td><td>${statusBadge(i.status)}</td><td><button class="text-button" data-record-action="print-invoice" data-id="${escapeHTML(i.id)}">Print</button> <button class="text-button" data-record-action="payment" data-id="${escapeHTML(i.id)}">Payment</button> <button class="text-button" data-record-action="delete-invoice" data-id="${escapeHTML(i.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`;
}

function openInvoiceDetails(invoice){
  if(!invoice)return;
  const paid=Number(invoice.paid||0),total=Number(invoice.total||0),balance=Math.max(0,total-paid);
  const items=(invoice.items||[]).map(item=>`<tr><td>${escapeHTML(item.description)}</td><td>${escapeHTML(item.quantity)}</td><td>${money(item.price)}</td><td>${money(item.total)}</td></tr>`).join("");
  const payments=Array.isArray(invoice.payments)?invoice.payments:[];
  const paymentRows=payments.length?payments.map(payment=>`<tr><td>${escapeHTML(payment.receiptNumber||"Receipt")}</td><td>${formatDate(payment.date)}</td><td>${escapeHTML(payment.method||"—")}</td><td>${money(payment.amount)}</td><td><button type="button" class="text-button" data-record-action="print-receipt" data-id="${escapeHTML(payment.id)}" data-invoice="${escapeHTML(invoice.id)}">Print receipt</button></td></tr>`).join(""):'<tr><td colspan="5" style="text-align:center;color:#8992a5">No payments recorded yet.</td></tr>';
  openModal(`Invoice ${escapeHTML(invoice.number)}`,`<div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:16px"><div><strong>${escapeHTML(invoice.customerName)}</strong><div style="font-size:12px;color:#8992a5;margin-top:4px">Invoice date: ${formatDate(invoice.date)} · Due: ${formatDate(invoice.dueDate)}</div></div><div>${statusBadge(invoice.status||getStatus(total,paid))}</div></div>
  <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-bottom:18px"><div style="background:#f5f4ff;padding:12px;border-radius:8px"><small>Total</small><strong style="display:block;margin-top:5px">${money(total)}</strong></div><div style="background:#f5f4ff;padding:12px;border-radius:8px"><small>Paid</small><strong style="display:block;margin-top:5px">${money(paid)}</strong></div><div style="background:#f5f4ff;padding:12px;border-radius:8px"><small>Balance</small><strong style="display:block;margin-top:5px">${money(balance)}</strong></div></div>
  <h3 style="margin:12px 0 8px">Items</h3><div style="overflow-x:auto"><table style="width:100%;font-size:12px"><thead><tr><th>Description</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${items||'<tr><td colspan="4">No item details available.</td></tr>'}</tbody></table></div>
  <h3 style="margin:18px 0 8px">Payment history</h3><div style="overflow-x:auto"><table style="width:100%;font-size:12px"><thead><tr><th>Receipt</th><th>Date</th><th>Method</th><th>Amount</th><th>Action</th></tr></thead><tbody>${paymentRows}</tbody></table></div>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:18px"><button type="button" class="primary-button" data-record-action="payment" data-id="${escapeHTML(invoice.id)}" ${balance<=0?'disabled':''}>${balance<=0?'Fully Paid':'Record Payment'}</button><button type="button" class="text-button" data-record-action="print-invoice" data-id="${escapeHTML(invoice.id)}">Print Invoice</button></div>`);
}
function renderQuotations(){
  const container=document.getElementById("quotationList");if(!data.quotations.length){container.innerHTML='<div class="empty-state">No quotations created yet.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>QUOTATION</th><th>CUSTOMER</th><th>DATE</th><th>TOTAL</th><th>ACTIONS</th></tr></thead><tbody>${data.quotations.map(q=>`<tr><td><strong>${escapeHTML(q.number)}</strong></td><td>${escapeHTML(q.customerName)}</td><td>${formatDate(q.date)}</td><td>${money(q.total)}</td><td><button class="text-button" data-record-action="print-quotation" data-id="${escapeHTML(q.id)}">Print</button> <button class="text-button" data-record-action="delete-quotation" data-id="${escapeHTML(q.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`;
}

function openCustomerForm(customer=null){
  openModal(customer?"Edit Customer":"Add Customer",`<form id="customerModalForm"><label>Customer Name *</label><input id="customerNameInput" required placeholder="Customer or company name" value="${escapeHTML(customer?.name||"")}"><label>Email Address</label><input id="customerEmailInput" type="email" value="${escapeHTML(customer?.email||"")}"><label>Phone Number</label><input id="customerPhoneInput" value="${escapeHTML(customer?.phone||"")}"><label>Address</label><textarea id="customerAddressInput">${escapeHTML(customer?.address||"")}</textarea><button type="submit" class="primary-button" style="width:100%">Save Customer</button></form>`);
  document.getElementById("customerModalForm").addEventListener("submit",event=>{event.preventDefault();const c={name:document.getElementById("customerNameInput").value.trim(),email:document.getElementById("customerEmailInput").value.trim(),phone:document.getElementById("customerPhoneInput").value.trim(),address:document.getElementById("customerAddressInput").value.trim()};if(!c.name)return;if(customer)Object.assign(customer,c);else data.customers.push({id:makeId(),...c});if(!saveData())return;closeModal();renderAll();showToast(customer?"Customer updated!":"Customer added!");});
}
function renderCustomers(){
  const search=(document.getElementById("customerSearch")?.value||"").toLowerCase(),customers=data.customers.filter(c=>[c.name,c.email,c.phone].some(v=>String(v||"").toLowerCase().includes(search))),container=document.getElementById("customerList");
  if(!customers.length){container.innerHTML='<div class="empty-state">No customers found. Add your first customer.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>NAME</th><th>EMAIL</th><th>PHONE</th><th>ACTIONS</th></tr></thead><tbody>${customers.map(c=>`<tr><td><strong>${escapeHTML(c.name)}</strong></td><td>${escapeHTML(c.email||"—")}</td><td>${escapeHTML(c.phone||"—")}</td><td><button class="text-button" data-record-action="edit-customer" data-id="${escapeHTML(c.id)}">Edit</button> <button class="text-button" data-record-action="delete-customer" data-id="${escapeHTML(c.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`;
}
function openProductForm(product=null){
  openModal(product?"Edit Product or Service":"Add Product or Service",`<form id="productModalForm"><label>Product / Service Name *</label><input id="productNameInput" required value="${escapeHTML(product?.name||"")}" placeholder="e.g. Graphic Design"><label>Unit Price *</label><input id="productPriceInput" type="number" min="0" step="0.01" required value="${product?escapeHTML(product.price):""}" placeholder="Enter price"><button type="submit" class="primary-button" style="width:100%">Save Item</button></form>`);
  document.getElementById("productModalForm").addEventListener("submit",event=>{event.preventDefault();const name=document.getElementById("productNameInput").value.trim(),price=Number(document.getElementById("productPriceInput").value);if(!name||!Number.isFinite(price)||price<0){showToast("Enter a valid product name and price.");return;}if(product){product.name=name;product.price=price;}else data.products.push({id:makeId(),name,price});if(!saveData())return;closeModal();renderAll();showToast(product?"Item updated!":"Item saved!");});
}
function renderProducts(){
  const container=document.getElementById("productList");if(!data.products.length){container.innerHTML='<div class="empty-state">No products or services saved yet.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>ITEM</th><th>UNIT PRICE</th><th>ACTIONS</th></tr></thead><tbody>${data.products.map(p=>`<tr><td><strong>${escapeHTML(p.name)}</strong></td><td>${money(p.price)}</td><td><button class="text-button" data-record-action="edit-product" data-id="${escapeHTML(p.id)}">Edit</button> <button class="text-button" data-record-action="delete-product" data-id="${escapeHTML(p.id)}">Delete</button></td></tr>`).join("")}</tbody></table>`;
}

function openPaymentForm(invoice){
  const balance=Math.max(0,invoice.total-invoice.paid);if(balance<=0){showToast("This invoice has already been fully paid.");return;}
  openModal("Record Customer Payment",`<p style="font-size:13px;color:#8992a5;margin-bottom:15px">Invoice: <strong>${escapeHTML(invoice.number)}</strong><br>Customer: <strong>${escapeHTML(invoice.customerName)}</strong></p>
  <div style="background:#f5f4ff;padding:15px;border-radius:9px;margin-bottom:16px"><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span>Total amount</span><strong>${money(invoice.total)}</strong></div><div style="display:flex;justify-content:space-between;margin-bottom:8px"><span>Already paid</span><strong>${money(invoice.paid)}</strong></div><div style="display:flex;justify-content:space-between"><strong>Outstanding balance</strong><strong>${money(balance)}</strong></div></div>
  <form id="paymentForm"><label>Payment Amount</label><input id="paymentAmount" type="number" min="0.01" max="${balance}" step="0.01" required><label>Payment Method</label><select id="paymentMethod"><option>Bank Transfer</option><option>Cash</option><option>Card</option><option>Mobile Money</option><option>Other</option></select><label>Payment Date</label><input id="paymentDate" type="date" value="${today()}" required><button class="primary-button" style="width:100%" type="submit">Record Payment</button></form>`);
  document.getElementById("paymentForm").addEventListener("submit",event=>{event.preventDefault();const amount=Number(document.getElementById("paymentAmount").value);if(!Number.isFinite(amount)||amount<=0||amount>balance+0.000001){showToast("Enter a valid payment amount within the outstanding balance.");return;}invoice.paid=Math.min(invoice.total,invoice.paid+amount);invoice.status=getStatus(invoice.total,invoice.paid);if(!Array.isArray(invoice.payments))invoice.payments=[];invoice.payments.push({id:makeId(),receiptNumber:`REC-${Date.now()}`,amount,method:document.getElementById("paymentMethod").value,date:document.getElementById("paymentDate").value,createdAt:Date.now()});if(!saveData())return;closeModal();renderAll();showToast("Payment recorded and receipt generated!");});
}
function renderReceipts(){
  const receipts=[];data.invoices.forEach(i=>(i.payments||[]).forEach(p=>receipts.push({...p,invoiceNumber:i.number,customerName:i.customerName,invoiceId:i.id})));receipts.sort((a,b)=>b.createdAt-a.createdAt);const container=document.getElementById("receiptList");
  if(!receipts.length){container.innerHTML='<div class="empty-state">No receipts yet. Record a payment on an invoice to generate a receipt.</div>';return;}
  container.innerHTML=`<table><thead><tr><th>RECEIPT</th><th>CUSTOMER</th><th>INVOICE</th><th>AMOUNT</th><th>DATE</th><th>ACTION</th></tr></thead><tbody>${receipts.map(r=>`<tr><td><strong>${escapeHTML(r.receiptNumber)}</strong></td><td>${escapeHTML(r.customerName)}</td><td>${escapeHTML(r.invoiceNumber)}</td><td>${money(r.amount)}</td><td>${formatDate(r.date)}</td><td><button class="text-button" data-record-action="print-receipt" data-id="${escapeHTML(r.id)}" data-invoice="${escapeHTML(r.invoiceId)}">Print</button></td></tr>`).join("")}</tbody></table>`;
}

function printDocument(record,type="invoice",payment=null){
  if(!record)return;const business=data.business,heading=type==="quotation"?"QUOTATION":type==="receipt"?"PAYMENT RECEIPT":"INVOICE";
  const itemsHTML=(record.items||[]).map(i=>`<tr><td>${escapeHTML(i.description)}</td><td>${i.quantity}</td><td>${money(i.price)}</td><td>${money(i.total)}</td></tr>`).join("");
  const receiptDetails=payment?`<div class="payment-info"><p><strong>Receipt number:</strong> ${escapeHTML(payment.receiptNumber)}</p><p><strong>Payment date:</strong> ${formatDate(payment.date)}</p><p><strong>Payment method:</strong> ${escapeHTML(payment.method)}</p><p><strong>Payment received:</strong> ${money(payment.amount)}</p></div>`:"";
  const totalsHTML=type==="receipt"?`<h2>Amount received: ${money(payment?.amount||0)}</h2>`:`<div class="totals"><p>Subtotal: <strong>${money(record.subtotal)}</strong></p><p>Discount: <strong>${money(record.discount)}</strong></p><p class="final-total">Total: <strong>${money(record.total)}</strong></p></div>`;
  const html=`<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading} - ${escapeHTML(record.number)}</title><style>
*{box-sizing:border-box}
:root{--ink:#172033;--muted:#697386;--brand:#5143d0;--brand-soft:#f1efff;--line:#e6e8ef;--paper:#fff}
html{background:#f2f4f8}
body{font-family:Arial,Helvetica,sans-serif;color:var(--ink);background:var(--paper);max-width:900px;min-height:100vh;margin:28px auto;padding:48px 54px;font-size:13px;line-height:1.55;box-shadow:0 8px 36px rgba(23,32,51,.08)}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:28px;border-bottom:3px solid var(--brand);padding-bottom:25px}
.header>div:first-child{min-width:0;flex:1}
.header>div:last-child{min-width:190px;text-align:right}
.business-print-logo{display:block;max-width:150px;max-height:82px;object-fit:contain;object-position:left center;margin:0 0 15px}
h1{font-size:26px;line-height:1.2;letter-spacing:-.7px;color:var(--brand);margin:0 0 9px;overflow-wrap:anywhere}
.header>div:last-child h1{font-size:23px;letter-spacing:1px}
.header p{margin:4px 0}
h2{font-size:19px;line-height:1.3;margin:26px 0 12px;color:var(--ink)}
.muted{color:var(--muted);line-height:1.7}
.details{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:28px 0 30px}
.details div{max-width:none;min-width:0;line-height:1.75;background:#f8f9fc;border:1px solid var(--line);border-radius:9px;padding:16px 18px;overflow-wrap:anywhere}
.details div strong{display:block;color:var(--brand);font-size:10px;letter-spacing:1px;margin-bottom:6px}
table{width:100%;border-collapse:separate;border-spacing:0;margin:20px 0 0;font-size:12px}
th{text-align:left;background:var(--brand);color:#fff;padding:12px 13px;font-size:10px;letter-spacing:.5px;text-transform:uppercase}
th:first-child{border-radius:7px 0 0 0}
th:last-child{border-radius:0 7px 0 0;text-align:right}
td{padding:13px;border-bottom:1px solid var(--line);vertical-align:top}
td:last-child{text-align:right;font-weight:600;white-space:nowrap}
td:nth-child(2),td:nth-child(3){white-space:nowrap}
tbody tr:nth-child(even){background:#fafaff}
.totals{width:min(100%,300px);margin:24px 0 0 auto;padding:13px 17px;background:#f8f9fc;border:1px solid var(--line);border-radius:9px}
.totals p{display:flex;justify-content:space-between;gap:18px;border-bottom:1px solid var(--line);padding:9px 0;margin:0}
.totals p:last-child{border-bottom:0}
.totals strong{white-space:nowrap}
.final-total{font-size:17px;color:var(--brand);font-weight:700}
.payment-info{background:var(--brand-soft);border-left:4px solid var(--brand);border-radius:7px;padding:15px 18px;margin-top:22px;line-height:1.8}
.payment-info p{margin:3px 0}
.notes{margin-top:28px;padding:16px 18px;border:1px solid var(--line);border-radius:8px;line-height:1.7;overflow-wrap:anywhere}
.notes p{margin:6px 0 0}
.footer{text-align:center;color:var(--muted);border-top:1px solid var(--line);margin-top:38px;padding-top:18px;font-size:11px}
.no-print{display:block;margin:28px auto 0;padding:12px 22px;background:var(--brand);color:white;border:0;border-radius:7px;font-weight:700;cursor:pointer}
@page{size:A4;margin:14mm}
@media print{html{background:#fff}body{max-width:none;min-height:0;margin:0;padding:0;box-shadow:none;font-size:11px}.no-print{display:none}.header{break-inside:avoid}.details{break-inside:avoid}thead{display:table-header-group}tr{break-inside:avoid}.footer{margin-top:28px}}
@media(max-width:600px){html{background:#fff}body{margin:0;padding:22px 17px;box-shadow:none}.header{gap:14px}.header>div:last-child{min-width:125px}.header>div:last-child h1{font-size:18px}h1{font-size:21px}.business-print-logo{max-width:120px;max-height:70px}.details{grid-template-columns:1fr;gap:10px;margin:20px 0}th,td{padding:9px 7px;font-size:10px}.totals{width:100%}}
</style></head><body>
  <div class="header"><div>${business.logo?'<img class="business-print-logo" src="'+escapeHTML(business.logo)+'" alt="Business logo">':""}<h1>${escapeHTML(business.name||"Your Business")}</h1><p class="muted">${escapeHTML(business.owner||"")}<br>${escapeHTML(business.address||"")}<br>${escapeHTML(business.phone||"")}<br>${escapeHTML(business.email||"")}</p></div><div style="text-align:right"><h1>${heading}</h1><p><strong>${escapeHTML(type==="receipt"?payment?.receiptNumber||"":record.number)}</strong></p><p class="muted">Date: ${formatDate(type==="receipt"?payment?.date:record.date)}</p>${type==="invoice"?`<p class="muted">Due: ${formatDate(record.dueDate)}</p>`:""}</div></div>
  <div class="details"><div><strong>BILL TO</strong><br>${escapeHTML(record.customerName)}<br>${escapeHTML(record.customerAddress||"")}<br>${escapeHTML(record.customerEmail||"")}<br>${escapeHTML(record.customerPhone||"")}</div><div><strong>DOCUMENT DETAILS</strong><br>${heading}<br>${escapeHTML(record.number)}</div></div>
  ${type!=="receipt"?`<table><thead><tr><th>Description</th><th>Qty</th><th>Unit Price</th><th>Total</th></tr></thead><tbody>${itemsHTML}</tbody></table>`:""}${totalsHTML}${receiptDetails}
  ${record.notes?`<div class="notes"><strong>Notes</strong><p>${escapeHTML(record.notes)}</p></div>`:""}<div class="footer">Thank you for your business.<br>Created with InvoiceEasy.</div><button class="no-print" onclick="window.print()" style="margin-top:30px;padding:12px 22px;background:#6658e8;color:white;border:0;border-radius:7px">Print / Save as PDF</button></body></html>`;
  const win=window.open("","_blank");if(!win){showToast("Allow pop-ups in your browser to print documents.");return;}win.document.open();win.document.write(html);win.document.close();
}

document.addEventListener("click",event=>{
  const button=event.target.closest("[data-record-action]");if(!button)return;
  const action=button.dataset.recordAction,id=button.dataset.id;
  if(action==="view-invoice"){const i=data.invoices.find(x=>x.id===id);if(i)openInvoiceDetails(i);return;}
  if(action==="payment"){const i=data.invoices.find(x=>x.id===id);if(i)openPaymentForm(i);return;}
  if(action==="print-invoice"){const i=data.invoices.find(x=>x.id===id);if(i)printDocument(i,"invoice");return;}
  if(action==="print-quotation"){const q=data.quotations.find(x=>x.id===id);if(q)printDocument(q,"quotation");return;}
  if(action==="print-receipt"){const i=data.invoices.find(x=>x.id===button.dataset.invoice),p=i?.payments?.find(x=>x.id===id);if(i&&p)printDocument(i,"receipt",p);return;}
  if(action==="edit-customer"){const c=findCustomer(id);if(c)openCustomerForm(c);return;}
  if(action==="edit-product"){const p=data.products.find(x=>x.id===id);if(p)openProductForm(p);return;}
  const confirmations={"delete-invoice":"Delete this invoice and its payment records?","delete-quotation":"Delete this quotation?","delete-customer":"Delete this customer?","delete-product":"Delete this product or service?"};
  if(confirmations[action]&&!confirm(confirmations[action]))return;
  if(action==="delete-invoice")data.invoices=data.invoices.filter(x=>x.id!==id);
  if(action==="delete-quotation")data.quotations=data.quotations.filter(x=>x.id!==id);
  if(action==="delete-customer")data.customers=data.customers.filter(x=>x.id!==id);
  if(action==="delete-product")data.products=data.products.filter(x=>x.id!==id);
  if(confirmations[action]){if(!saveData())return;renderAll();showToast("Record deleted.");}
});

let pendingBusinessLogo=data.business.logo||"";
function updateBusinessLogoPreview(logo){
  const preview=document.getElementById("businessLogoPreview"),empty=document.getElementById("businessLogoEmpty"),remove=document.getElementById("removeBusinessLogo");
  if(logo){preview.src=logo;preview.hidden=false;empty.hidden=true;remove.hidden=false;}
  else{preview.removeAttribute("src");preview.hidden=true;empty.hidden=false;remove.hidden=true;}
}
function loadBusinessProfile(){
  const b=data.business;document.getElementById("businessName").value=b.name||"";document.getElementById("ownerName").value=b.owner||"";document.getElementById("businessEmail").value=b.email||"";document.getElementById("businessPhone").value=b.phone||"";document.getElementById("businessAddress").value=b.address||"";document.getElementById("businessCurrency").value=b.currency||"NGN";
  pendingBusinessLogo=b.logo||"";updateBusinessLogoPreview(pendingBusinessLogo);
}
document.getElementById("businessLogoInput").addEventListener("change",event=>{
  const file=event.target.files&&event.target.files[0];if(!file)return;
  if(!["image/png","image/jpeg","image/webp"].includes(file.type)){showToast("Please choose a PNG, JPG or WebP image.");event.target.value="";return;}
  if(file.size>700*1024){showToast("Logo is too large. Choose an image under 700 KB.");event.target.value="";return;}
  const reader=new FileReader();
  reader.onload=()=>{pendingBusinessLogo=String(reader.result||"");updateBusinessLogoPreview(pendingBusinessLogo);};
  reader.onerror=()=>showToast("Unable to read this image. Please try another file.");
  reader.readAsDataURL(file);
});
document.getElementById("removeBusinessLogo").addEventListener("click",()=>{
  pendingBusinessLogo="";document.getElementById("businessLogoInput").value="";updateBusinessLogoPreview("");
});
document.getElementById("businessForm").addEventListener("submit",event=>{
  event.preventDefault();data.business={...data.business,name:document.getElementById("businessName").value.trim(),owner:document.getElementById("ownerName").value.trim(),email:document.getElementById("businessEmail").value.trim(),phone:document.getElementById("businessPhone").value.trim(),address:document.getElementById("businessAddress").value.trim(),currency:document.getElementById("businessCurrency").value,logo:pendingBusinessLogo};
  if(!saveData())return;renderAll();document.getElementById("businessMessage").textContent="Business profile saved successfully!";showToast("Business profile updated.");
});
document.getElementById("invoiceSearch").addEventListener("input",renderInvoices);
document.getElementById("invoiceFilter").addEventListener("change",renderInvoices);
document.getElementById("customerSearch").addEventListener("input",renderCustomers);
function renderAll(){renderDashboard();renderInvoices();renderQuotations();renderCustomers();renderProducts();renderReceipts();}
loadBusinessProfile();renderAll();


/* DATA BACKUP AND RESTORE */
const BACKUP_FORMAT = "invoiceeasy-backup";
const BACKUP_VERSION = 1;

function createBackupPayload(sourceData = data) {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    app: "InvoiceEasy",
    data: JSON.parse(JSON.stringify(sourceData))
  };
}

function downloadBackup(sourceData = data, suffix = "") {
  const payload = createBackupPayload(sourceData);
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const date = new Date().toISOString().replace(/[:.]/g, "-");
  link.href = url;
  link.download = `invoiceeasy-backup${suffix ? "-" + suffix : ""}-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function validateBackupPayload(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("This file is not a valid InvoiceEasy backup.");
  }
  if (payload.format !== BACKUP_FORMAT || payload.version !== BACKUP_VERSION) {
    throw new Error("Unsupported backup format or version. Choose a backup created by this version of InvoiceEasy.");
  }
  const restored = payload.data;
  if (!restored || typeof restored !== "object" || Array.isArray(restored)) {
    throw new Error("The backup does not contain valid business data.");
  }
  if (!restored.business || typeof restored.business !== "object" || Array.isArray(restored.business)) {
    throw new Error("The backup is missing the business profile.");
  }
  for (const key of ["customers", "products", "invoices", "quotations"]) {
    if (!Array.isArray(restored[key]) || restored[key].some(record => !record || typeof record !== "object" || Array.isArray(record))) {
      throw new Error(`The backup contains invalid ${key} records.`);
    }
  }
  return {
    ...structuredClone(defaultData),
    ...restored,
    business: { ...structuredClone(defaultData.business), ...restored.business },
    customers: restored.customers,
    products: restored.products,
    invoices: restored.invoices,
    quotations: restored.quotations
  };
}

document.getElementById("exportBackupButton").addEventListener("click", () => {
  try {
    downloadBackup();
    document.getElementById("backupMessage").textContent = "Backup downloaded. Store it somewhere safe.";
    showToast("InvoiceEasy backup downloaded.");
  } catch (error) {
    console.error("Backup export failed:", error);
    showToast("Unable to create backup. Please try again.");
  }
});

document.getElementById("restoreBackupButton").addEventListener("click", async () => {
  const fileInput = document.getElementById("backupFileInput");
  const message = document.getElementById("backupMessage");
  const file = fileInput.files && fileInput.files[0];
  if (!file) {
    message.textContent = "Choose an InvoiceEasy backup file first.";
    return;
  }
  if (file.size > 15 * 1024 * 1024) {
    message.textContent = "This backup is larger than 15 MB. Please use a smaller backup file.";
    return;
  }
  try {
    const payload = JSON.parse(await file.text());
    const restoredData = validateBackupPayload(payload);
    const confirmed = confirm("Restoring this backup will replace the records currently stored in this browser. InvoiceEasy will download a safety backup of the current records first. Continue?");
    if (!confirmed) return;

    const currentStorage = localStorage.getItem(STORAGE_KEY);
    downloadBackup(data, "before-restore");
    const serialized = JSON.stringify(restoredData);
    try {
      localStorage.setItem(STORAGE_KEY, serialized);
    } catch (storageError) {
      if (currentStorage === null) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, currentStorage);
      throw new Error("The backup could not fit in this browser's storage. Your current records have not been replaced.");
    }

    data = restoredData;
    pendingBusinessLogo = data.business.logo || "";
    loadBusinessProfile();
    renderAll();
    fileInput.value = "";
    message.textContent = "Backup restored successfully. Your previous browser data was downloaded as a safety backup.";
    showToast("InvoiceEasy backup restored.");
  } catch (error) {
    console.error("Backup restore failed:", error);
    message.textContent = error.message || "Unable to restore this backup. Your existing records were not intentionally changed.";
  }
});

