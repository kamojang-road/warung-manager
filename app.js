const KEY = "warungManagerData";

const emptyDB = {
  products: [], sales: [], purchases: [], expenses: [],
  capital: [], dailyChecks: [], cash: 0, bank: 0
};

let db;
try {
  const old = JSON.parse(localStorage.getItem(KEY) || "null");
  db = { ...emptyDB, ...(old || {}) };
  ["products", "sales", "purchases", "expenses", "capital", "dailyChecks"]
    .forEach(k => { if (!Array.isArray(db[k])) db[k] = []; });
} catch {
  db = { ...emptyDB };
}

let currentPage = "dashboard";

const $ = id => document.getElementById(id);
const num = v => Number(v || 0);
const rupiah = v => "Rp" + num(v).toLocaleString("id-ID");
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
})[c]);
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  updateHeader();
}

function updateHeader() {
  const d = new Date();
  const dateText = d.toLocaleDateString("id-ID", {
    weekday:"long", day:"numeric", month:"long", year:"numeric"
  });
  if ($("todayLabel")) $("todayLabel").textContent = dateText;
}

function setTitle(title, description = "") {
  $("pageTitle").textContent = title;
  $("mobilePageTitle").textContent = title;
  $("pageDescription").textContent = description;
}

function navigate(name) {
  if (name === "more") {
    name = currentPage === "capital" || currentPage === "expenses" ||
      currentPage === "pending" ? "dashboard" : "capital";
  }
  currentPage = name;
  document.querySelectorAll("[data-page]").forEach(b => {
    b.classList.toggle("active", b.dataset.page === name);
  });

  const pages = {
    dashboard: dashboardPage,
    sales: salesPage,
    products: productsPage,
    purchases: purchasesPage,
    pending: pendingPage,
    capital: capitalPage,
    expenses: expensesPage,
    reports: reportsPage
  };
  (pages[name] || dashboardPage)();
}

document.addEventListener("click", e => {
  const button = e.target.closest("[data-page]");
  if (button) navigate(button.dataset.page);
});

function panel(title, subtitle, content) {
  return `
    <section class="panel">
      <div class="panel-heading">
        <div><h3>${title}</h3><p>${subtitle || ""}</p></div>
      </div>
      ${content}
    </section>`;
}

function stat(title, value, icon, color, note) {
  return `
    <div class="stat-card ${color || "green"}">
      <div class="stat-top"><span>${title}</span><span class="stat-icon">${icon}</span></div>
      <strong>${value}</strong>
      <small>${note || ""}</small>
    </div>`;
}

function dashboardPage() {
  setTitle("Dashboard", "Ringkasan aktivitas dan kondisi keuangan warung.");
  const date = today();
  const sales = db.sales.filter(x => x.date === date);
  const expenses = db.expenses.filter(x => x.date === date && x.type === "Operasional");
  const omzet = sales.reduce((s,x) => s + num(x.total), 0);
  const expense = expenses.reduce((s,x) => s + num(x.amount), 0);
  const pending = getPendingItems();

  $("content").innerHTML = `
    <div class="summary-grid">
      ${stat("Omzet Hari Ini", rupiah(omzet), "↗", "green", "Total penjualan hari ini")}
      ${stat("Saldo Cash", rupiah(db.cash), "▣", "orange", "Uang tunai tercatat")}
      ${stat("Saldo QRIS", rupiah(db.bank), "▤", "blue", "Saldo pembayaran digital")}
      ${stat("Pengeluaran Hari Ini", rupiah(expense), "↘", "red", "Biaya operasional")}
    </div>

    ${panel("Menu Cepat", "Akses fitur operasional warung.", `
      <div class="quick-grid">
        <button class="quick-button" data-page="sales"><span>▣</span><strong>Rekap Penjualan</strong></button>
        <button class="quick-button" data-page="products"><span>▦</span><strong>Barang & Stok</strong></button>
        <button class="quick-button" data-page="purchases"><span>＋</span><strong>Pembelian Stok</strong></button>
        <button class="quick-button" data-page="reports"><span>▤</span><strong>Laporan</strong></button>
      </div>
    `)}

    <div class="content-grid">
      ${panel("Aktivitas Hari Ini", "Ringkasan pencatatan harian.", `
        <div class="info-row"><span>Jumlah catatan penjualan</span><strong>${sales.length}</strong></div>
        <div class="info-row"><span>Omzet hari ini</span><strong class="positive">${rupiah(omzet)}</strong></div>
        <div class="info-row"><span>Pengeluaran operasional</span><strong>${rupiah(expense)}</strong></div>
        <div class="info-row"><span>Barang belum terdaftar</span><strong>${pending.length} jenis</strong></div>
      `)}
      ${panel("Informasi Persediaan", "Kondisi data barang.", `
        <div class="info-row"><span>Jumlah produk</span><strong>${db.products.length}</strong></div>
        <div class="info-row"><span>Jenis barang belum terdaftar</span><strong>${pending.length}</strong></div>
        <div class="info-row"><span>Jumlah catatan pembelian</span><strong>${db.purchases.length}</strong></div>
        <div class="info-row"><span>Nilai stok tercatat</span><strong>${rupiah(stockValue())}</strong></div>
      `)}
    </div>
  `;
}

function stockValue() {
  return db.products.reduce((s,p) => s + num(p.stock) * num(p.cost), 0);
}

function field(label, name, type = "text", value = "", extra = "") {
  return `<div class="field">
    <label>${label}</label>
    <input type="${type}" name="${name}" value="${safe(value)}" ${extra}>
  </div>`;
}

function selectField(label, name, options) {
  return `<div class="field"><label>${label}</label><select name="${name}">${options}</select></div>`;
}

function productOptions() {
  return db.products.map(p =>
    `<option value="${safe(p.id)}">${safe(p.name)} — stok ${num(p.stock)} ${safe(p.unit)}</option>`
  ).join("");
}

function productsPage() {
  setTitle("Barang & Stok", "Kelola data barang dan persediaan toko.");
  const rows = db.products.map(p => `
    <tr>
      <td><strong>${safe(p.name)}</strong></td>
      <td>${num(p.stock)} ${safe(p.unit)}</td>
      <td>${rupiah(p.cost)}</td>
      <td>${rupiah(p.sellPrice)}</td>
      <td>${safe(p.packName || "-")}</td>
    </tr>`).join("");

  $("content").innerHTML = `
    ${panel("Tambah Barang atau Stok", "Satu menu untuk barang baru maupun stok barang yang sudah terdaftar.", `
      <form id="productForm" class="form-card">
        <div class="form-grid">
          ${selectField("Tindakan", "mode", `
            <option value="new">Daftarkan barang baru</option>
            <option value="restock">Tambah stok barang yang sudah ada</option>`)}
          <div class="field" id="existingField" style="display:none">
            <label>Pilih barang</label><select name="productId">${productOptions()}</select>
          </div>
          <div id="newFields" class="field full">
            <div class="form-grid">
              ${field("Nama barang","name","text","","required placeholder='Contoh: Indomie goreng'")}
              ${field("Satuan terkecil","unit","text","","required placeholder='bungkus, batang, butir'")}
              ${field("Isi per kemasan pembelian","packContent","number","1","min='1' required")}
              ${field("Nama kemasan","packName","text","","placeholder='dus, pak, krat'")}
              ${field("Harga jual per satuan terkecil","sellPrice","number","","min='0'")}
            </div>
          </div>
          ${field("Jumlah kemasan dibeli","quantity","number","","min='0.01' step='any' required")}
          ${field("Harga beli per kemasan","buyPrice","number","","min='0' required")}
          ${selectField("Pembayaran","method",'<option value="cash">Cash</option><option value="bank">QRIS / Saldo</option>')}
        </div>
        <p class="hint">Contoh: satu dus berisi 40 bungkus. Masukkan jumlah dus dan isi per kemasan 40. Stok otomatis dihitung dalam bungkus.</p>
        <div class="btn-row"><button class="btn">Simpan Barang / Stok</button></div>
      </form>
    `)}
    ${panel("Data Barang", "Daftar persediaan yang sudah terdaftar.", rows ? `
      <div class="table-wrap"><table>
        <thead><tr><th>Nama Barang</th><th>Stok</th><th>Modal / Unit</th><th>Harga Jual</th><th>Kemasan</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>` : `<div class="empty">Belum ada barang terdaftar.</div>`)}
  `;

  $("productForm").addEventListener("change", e => {
    if (e.target.name === "mode") toggleProductMode();
  });
  toggleProductMode();
}

function toggleProductMode() {
  const mode = $("productForm").elements.mode.value;
  $("existingField").style.display = mode === "restock" ? "flex" : "none";
  $("newFields").style.display = mode === "new" ? "block" : "none";
}

function purchasesPage() {
  setTitle("Pembelian Stok", "Riwayat barang yang dibeli untuk persediaan.");
  const rows = db.purchases.slice().reverse().map(x => {
    const p = db.products.find(p => p.id === x.productId);
    return `<tr><td>${safe(x.date)}</td><td>${safe(p?.name || "Barang")}</td>
      <td>${num(x.quantity)} ${safe(p?.unit || "")}</td>
      <td>${rupiah(x.total)}</td><td>${x.method === "cash" ? "Cash" : "QRIS"}</td></tr>`;
  }).join("");

  $("content").innerHTML = `
    ${panel("Pencatatan Pembelian", "Pembelian stok dilakukan melalui menu Barang & Stok.", `
      <p>Untuk menambah barang baru atau menambah stok barang yang sudah ada, gunakan satu menu pengelolaan stok.</p>
      <button class="btn" data-page="products">Buka Barang & Stok</button>
    `)}
    ${panel("Riwayat Pembelian", "Daftar pembelian yang sudah dicatat.", rows ? `
      <div class="table-wrap"><table>
        <thead><tr><th>Tanggal</th><th>Barang</th><th>Jumlah</th><th>Total Beli</th><th>Pembayaran</th></tr></thead>
        <tbody>${rows}</tbody>
      </table></div>` : `<div class="empty">Belum ada riwayat pembelian.</div>`)}
  `;
}

function salesPage() {
  setTitle("Rekap Penjualan", "Catat barang terjual dan cocokkan uang harian.");
  const date = today();

  $("content").innerHTML = `
    ${panel("Input Penjualan Harian", "Masukkan barang yang terjual selama hari ini.", `
      <form id="salesForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal penjualan","date","date",date,"required")}
          ${selectField("Status barang","status",`
            <option value="registered">Barang sudah terdaftar</option>
            <option value="unknown">Barang belum terdaftar</option>`)}
          <div class="field" id="registeredField">
            <label>Pilih barang</label><select name="productId">${productOptions()}</select>
          </div>
          <div class="field" id="unknownField" style="display:none">
            <label>Nama barang</label><input name="unknownName" placeholder="Nama barang">
            <label>Satuan</label><input name="unknownUnit" placeholder="butir, batang, bungkus">
          </div>
          ${field("Jumlah terjual","quantity","number","","min='0.01' step='any' required")}
          ${field("Harga jual per satuan","price","number","","min='0' required")}
          ${selectField("Metode pembayaran","method",'<option value="cash">Cash</option><option value="bank">QRIS / Saldo</option>')}
        </div>
        <div class="btn-row"><button class="btn">Simpan Penjualan</button></div>
      </form>
    `)}
    ${panel("Rekap Penjualan", "Penjualan pada tanggal yang dipilih.", `
      <div class="field" style="max-width:220px;margin-bottom:14px">
        <label>Lihat tanggal</label><input type="date" id="salesDate" value="${date}">
      </div>
      <div id="salesTable">${dailySalesTable(date)}</div>
    `)}
    ${panel("Pencocokan Uang Aktual", "Bandingkan penerimaan penjualan dengan uang yang benar-benar dihitung.", `
      <form id="checkForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal","date","date",date,"required")}
          ${field("Cash aktual dari penjualan","cashActual","number","","min='0' required")}
          ${field("QRIS aktual dari penjualan","bankActual","number","","min='0' required")}
        </div>
        <div class="btn-row"><button class="btn">Simpan Pencocokan</button></div>
      </form>
      <div id="checkResult">${checkResult(date)}</div>
    `)}
  `;

  $("salesForm").elements.status.addEventListener("change", toggleSaleMode);
  $("salesDate").addEventListener("change", e => {
    $("salesTable").innerHTML = dailySalesTable(e.target.value);
  });
  toggleSaleMode();
}

function toggleSaleMode() {
  const unknown = $("salesForm").elements.status.value === "unknown";
  $("registeredField").style.display = unknown ? "none" : "flex";
  $("unknownField").style.display = unknown ? "flex" : "none";
}

function dailySalesTable(date) {
  const rows = db.sales.filter(x => x.date === date);
  if (!rows.length) return `<div class="empty">Belum ada penjualan pada tanggal ini.</div>`;

  const total = rows.reduce((s,x) => s + num(x.total), 0);
  const cash = rows.filter(x => x.method === "cash").reduce((s,x) => s + num(x.total), 0);
  const bank = rows.filter(x => x.method === "bank").reduce((s,x) => s + num(x.total), 0);

  return `
    <div class="table-wrap"><table>
      <thead><tr><th>Barang</th><th>Jumlah</th><th>Pembayaran</th><th>Total</th></tr></thead>
      <tbody>${rows.map(x => `<tr>
        <td>${safe(x.name)} ${x.registered ? "" : "<small>(Belum terdaftar)</small>"}</td>
        <td>${num(x.quantity)} ${safe(x.unit)}</td>
        <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
        <td><strong>${rupiah(x.total)}</strong></td>
      </tr>`).join("")}</tbody>
    </table></div>
    <div class="info-row"><span>Penerimaan Cash</span><strong>${rupiah(cash)}</strong></div>
    <div class="info-row"><span>Penerimaan QRIS</span><strong>${rupiah(bank)}</strong></div>
    <div class="info-row"><span>Total Omzet</span><strong class="positive">${rupiah(total)}</strong></div>
  `;
}

function checkResult(date) {
  const check = db.dailyChecks.find(x => x.date === date);
  if (!check) return `<div class="empty">Belum ada pencocokan uang pada tanggal ini.</div>`;
  const rows = db.sales.filter(x => x.date === date);
  const cash = rows.filter(x => x.method === "cash").reduce((s,x) => s + num(x.total), 0);
  const bank = rows.filter(x => x.method === "bank").reduce((s,x) => s + num(x.total), 0);
  const cashDiff = num(check.cashActual) - cash;
  const bankDiff = num(check.bankActual) - bank;
  return `
    <div class="info-row"><span>Selisih Cash</span><strong class="${cashDiff < 0 ? "negative" : "positive"}">${rupiah(cashDiff)}</strong></div>
    <div class="info-row"><span>Selisih QRIS</span><strong class="${bankDiff < 0 ? "negative" : "positive"}">${rupiah(bankDiff)}</strong></div>
  `;
}

function getPendingItems() {
  const map = {};
  db.sales.filter(x => !x.registered).forEach(x => {
    const key = x.name.trim().toLowerCase();
    if (!map[key]) map[key] = { name:x.name, unit:x.unit || "", quantity:0, total:0 };
    map[key].quantity += num(x.quantity);
    map[key].total += num(x.total);
  });
  return Object.values(map);
}

function pendingPage() {
  setTitle("Barang Belum Terdaftar", "Barang yang sudah terjual tetapi belum masuk database stok.");
  const items = getPendingItems();

  $("content").innerHTML = panel("Daftar Barang", "Penjualan barang ini sudah masuk ke omzet.", items.length ? `
    <div class="table-wrap"><table>
      <thead><tr><th>Nama Barang</th><th>Terjual</th><th>Omzet</th><th>Aksi</th></tr></thead>
      <tbody>${items.map(x => `<tr>
        <td>${safe(x.name)}</td><td>${x.quantity} ${safe(x.unit)}</td>
        <td>${rupiah(x.total)}</td><td><button class="btn secondary" data-register="${safe(x.name)}">Daftarkan</button></td>
      </tr>`).join("")}</tbody>
    </table></div>
    <p class="hint">Mendaftarkan barang tidak akan menambahkan penjualan kedua kali. Riwayat penjualan lama tetap tersimpan.</p>
  ` : `<div class="empty">Tidak ada barang yang belum terdaftar.</div>`);

  $("content").querySelectorAll("[data-register]").forEach(b => {
    b.addEventListener("click", () => {
      sessionStorage.setItem("draftProductName", b.dataset.register);
      navigate("products");
      const form = $("productForm");
      form.elements.name.value = b.dataset.register;
    });
  });
}

function capitalPage() {
  setTitle("Modal & Saldo", "Catat modal awal atau tambahan modal warung.");
  const rows = db.capital.slice().reverse().map(x => `
    <tr><td>${safe(x.date)}</td><td>${safe(x.note || "Modal")}</td>
    <td>${rupiah(x.amount)}</td><td>${x.method === "cash" ? "Cash" : "QRIS"}</td></tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Saldo Saat Ini", "Posisi saldo berdasarkan seluruh transaksi tercatat.", `
      <div class="summary-grid">
        ${stat("Saldo Cash",rupiah(db.cash),"▣","orange","Uang tunai")}
        ${stat("Saldo QRIS",rupiah(db.bank),"▤","blue","Saldo digital")}
      </div>
    `)}
    ${panel("Tambah Modal", "Catat uang yang dimasukkan sebagai modal toko.", `
      <form id="capitalForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal","date","date",today(),"required")}
          ${field("Keterangan","note","text","","placeholder='Modal awal warung'")}
          ${field("Jumlah modal","amount","number","","min='1' required")}
          ${selectField("Masuk ke","method",'<option value="cash">Cash</option><option value="bank">QRIS / Saldo</option>')}
        </div>
        <div class="btn-row"><button class="btn">Simpan Modal</button></div>
      </form>
    `)}
    ${panel("Riwayat Modal", "Daftar modal yang pernah dimasukkan.", rows ? `
      <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jumlah</th><th>Metode</th></tr></thead><tbody>${rows}</tbody></table></div>
    ` : `<div class="empty">Belum ada catatan modal.</div>`)}
  `;
}

function expensesPage() {
  setTitle("Pengeluaran", "Pisahkan biaya operasional dengan pengambilan pribadi.");
  const rows = db.expenses.slice().reverse().map(x => `
    <tr><td>${safe(x.date)}</td><td>${safe(x.note)}</td><td>${safe(x.type)}</td>
    <td>${rupiah(x.amount)}</td><td>${x.method === "cash" ? "Cash" : "QRIS"}</td></tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Catat Pengeluaran", "Pengeluaran operasional mengurangi laba. Prive bukan biaya operasional.", `
      <form id="expenseForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal","date","date",today(),"required")}
          ${field("Keterangan","note","text","","placeholder='Listrik, transportasi, dll.'")}
          ${selectField("Jenis pengeluaran","type",'<option value="Operasional">Operasional warung</option><option value="Prive">Pengambilan pribadi</option>')}
          ${field("Jumlah","amount","number","","min='1' required")}
          ${selectField("Dibayar dari","method",'<option value="cash">Cash</option><option value="bank">QRIS / Saldo</option>')}
        </div>
        <div class="btn-row"><button class="btn">Simpan Pengeluaran</button></div>
      </form>
    `)}
    ${panel("Riwayat Pengeluaran", "Seluruh pengeluaran yang tercatat.", rows ? `
      <div class="table-wrap"><table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jenis</th><th>Jumlah</th><th>Metode</th></tr></thead><tbody>${rows}</tbody></table></div>
    ` : `<div class="empty">Belum ada pengeluaran.</div>`)}
  `;
}

function reportsPage() {
  setTitle("Laporan Keuangan", "Ringkasan omzet, modal barang, dan keuntungan.");
  const omzet = db.sales.reduce((s,x) => s + num(x.total), 0);
  const cogs = db.sales.reduce((s,x) => s + num(x.cogs), 0);
  const operational = db.expenses.filter(x => x.type === "Operasional")
    .reduce((s,x) => s + num(x.amount), 0);
  const gross = omzet - cogs;
  const net = gross - operational;

  $("content").innerHTML = `
    ${panel("Ringkasan Keuangan", "Akumulasi sejak pembukuan dimulai.", `
      <div class="summary-grid">
        ${stat("Total Omzet",rupiah(omzet),"↗","green","Seluruh penjualan")}
        ${stat("Total HPP",rupiah(cogs),"▦","blue","Modal barang terjual")}
        ${stat("Laba Kotor",rupiah(gross),"◈","orange","Omzet dikurangi HPP")}
        ${stat("Laba Bersih",rupiah(net),"✓","green","Setelah biaya operasional")}
      </div>
      <div class="info-row"><span>Pengeluaran operasional</span><strong>${rupiah(operational)}</strong></div>
      <div class="info-row"><span>Pengambilan pribadi (Prive)</span><strong>${rupiah(db.expenses.filter(x => x.type === "Prive").reduce((s,x) => s + num(x.amount), 0))}</strong></div>
      <div class="info-row"><span>Saldo Cash</span><strong>${rupiah(db.cash)}</strong></div>
      <div class="info-row"><span>Saldo QRIS</span><strong>${rupiah(db.bank)}</strong></div>
      <div class="info-row"><span>Nilai stok saat ini</span><strong>${rupiah(stockValue())}</strong></div>
      <p class="hint">HPP barang yang belum terdaftar belum dapat dihitung sebelum modal barang dilengkapi. Laba bersih ini merupakan perkiraan berdasarkan data yang sudah dicatat.</p>
    `)}
  `;
}

function changeBalance(method, amount) {
  if (method === "cash") db.cash += amount;
  else db.bank += amount;
}

function formObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

$("content").addEventListener("submit", event => {
  const form = event.target;
  const data = formObject(form);

  if (form.id === "capitalForm") {
    event.preventDefault();
    const amount = num(data.amount);
    changeBalance(data.method, amount);
    db.capital.push({ id:id(), date:data.date, note:data.note, amount, method:data.method });
    save(); navigate("capital");
  }

  if (form.id === "productForm") {
    event.preventDefault();
    const packCount = num(data.quantity);
    const buyPrice = num(data.buyPrice);
    const method = data.method;
    let product;

    if (data.mode === "new") {
      const packContent = Math.max(1, num(data.packContent));
      const quantity = packCount * packContent;
      if (!data.name.trim() || !data.unit.trim() || quantity <= 0) {
        alert("Lengkapi nama barang, satuan, dan jumlah pembelian.");
        return;
      }
      product = {
        id:id(), name:data.name.trim(), unit:data.unit.trim(),
        packName:data.packName, packContent,
        stock:quantity, cost:(packCount * buyPrice) / quantity,
        sellPrice:num(data.sellPrice)
      };
      db.products.push(product);
    } else {
      product = db.products.find(p => p.id === data.productId);
      if (!product) { alert("Pilih barang terlebih dahulu."); return; }
      const packContent = Math.max(1, num(product.packContent || 1));
      const quantity = packCount * packContent;
      const oldValue = num(product.stock) * num(product.cost);
      const newStock = num(product.stock) + quantity;
      product.cost = newStock > 0 ? (oldValue + packCount * buyPrice) / newStock : 0;
      product.stock = newStock;
    }

    const packContent = data.mode === "new" ? Math.max(1,num(data.packContent)) : Math.max(1,num(product.packContent || 1));
    db.purchases.push({
      id:id(), date:today(), productId:product.id,
      quantity:packCount * packContent, total:packCount * buyPrice, method
    });
    changeBalance(method, -(packCount * buyPrice));
    save(); navigate("products");
  }

  if (form.id === "salesForm") {
    event.preventDefault();
    const quantity = num(data.quantity);
    const price = num(data.price);
    const total = quantity * price;
    let product = null, name = "", unit = "", cogs = 0;
    const registered = data.status === "registered";

    if (registered) {
      product = db.products.find(p => p.id === data.productId);
      if (!product) { alert("Pilih barang terdaftar."); return; }
      if (quantity > num(product.stock)) {
        alert("Stok tidak mencukupi. Tersedia: " + product.stock + " " + product.unit);
        return;
      }
      name = product.name; unit = product.unit;
      cogs = quantity * num(product.cost);
      product.stock -= quantity;
    } else {
      name = data.unknownName.trim();
      unit = data.unknownUnit.trim();
      if (!name) { alert("Masukkan nama barang."); return; }
    }

    db.sales.push({
      id:id(), date:data.date, productId:product?.id || null,
      name, unit, quantity, price, total, cogs,
      method:data.method, registered
    });
    changeBalance(data.method, total);
    save(); navigate("sales");
  }

  if (form.id === "checkForm") {
    event.preventDefault();
    const check = {
      date:data.date, cashActual:num(data.cashActual), bankActual:num(data.bankActual)
    };
    const old = db.dailyChecks.find(x => x.date === data.date);
    if (old) Object.assign(old, check);
    else db.dailyChecks.push(check);
    save(); navigate("sales");
  }

  if (form.id === "expenseForm") {
    event.preventDefault();
    const amount = num(data.amount);
    db.expenses.push({
      id:id(), date:data.date, note:data.note,
      type:data.type, amount, method:data.method
    });
    changeBalance(data.method, -amount);
    save(); navigate("expenses");
  }
});

updateHeader();
navigate("dashboard");