
const KEY = "warungManagerData";

const emptyDB = {
  products: [],
  sales: [],
  purchases: [],
  expenses: [],
  capital: [],
  dailyChecks: [],
  profitShares: [],
  cash: 0,
  bank: 0
};

let db;

try {
  const old = JSON.parse(localStorage.getItem(KEY) || "null");
  db = { ...emptyDB, ...(old || {}) };

  [
    "products", "sales", "purchases", "expenses",
    "capital", "dailyChecks", "profitShares"
  ].forEach(k => {
    if (!Array.isArray(db[k])) db[k] = [];
  });

  // Penyesuaian data produk lama tanpa menghapus riwayat.
  db.products.forEach(p => {
    p.stock = Number(p.stock || 0);
    p.cost = Number(p.cost || 0);
    p.sellPrice = Number(p.sellPrice || 0);
    p.unit = p.unit || "pcs";
    p.packName = p.packName || "kemasan";
    p.packContent = Number(p.packContent || 1);

    if (!Array.isArray(p.saleUnits) || !p.saleUnits.length) {
      p.saleUnits = [
        { name: p.unit, factor: 1 }
      ];
    }

    if (!p.saleUnits.some(u => Number(u.factor) === 1)) {
      p.saleUnits.unshift({ name: p.unit, factor: 1 });
    }
  });
} catch {
  db = { ...emptyDB };
}

let currentPage = "dashboard";

const $ = id => document.getElementById(id);
const num = v => Number(v || 0);
const rupiah = v => "Rp" + Math.round(num(v)).toLocaleString("id-ID");
const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const safe = v => String(v ?? "").replace(/[&<>"']/g, c => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[c]);

const dateText = date => {
  if (!date) return "-";
  return new Date(date + "T00:00:00").toLocaleDateString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric"
  });
};

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  updateHeader();
}

function updateHeader() {
  const el = $("todayLabel");
  if (el) {
    el.textContent = new Date().toLocaleDateString("id-ID", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }
}

function setTitle(title, description = "") {
  if ($("pageTitle")) $("pageTitle").textContent = title;
  if ($("mobilePageTitle")) $("mobilePageTitle").textContent = title;
  if ($("pageDescription")) $("pageDescription").textContent = description;
}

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
      <div class="stat-top">
        <span>${title}</span>
        <span class="stat-icon">${icon || ""}</span>
      </div>
      <strong>${value}</strong>
      <small>${note || ""}</small>
    </div>`;
}

function field(label, name, type = "text", value = "", extra = "") {
  return `
    <div class="field">
      <label>${label}</label>
      <input type="${type}" name="${name}" value="${safe(value)}" ${extra}>
    </div>`;
}

function selectField(label, name, options) {
  return `
    <div class="field">
      <label>${label}</label>
      <select name="${name}">${options}</select>
    </div>`;
}

function stockValue() {
  return db.products.reduce(
    (sum, p) => sum + num(p.stock) * num(p.cost), 0
  );
}

function totalOmzet() {
  return db.sales.reduce((sum, x) => sum + num(x.total), 0);
}

function totalHPP() {
  return db.sales.reduce((sum, x) => sum + num(x.cogs), 0);
}

function totalOperasional() {
  return db.expenses
    .filter(x => x.type === "Operasional")
    .reduce((sum, x) => sum + num(x.amount), 0);
}

function labaBersih() {
  return totalOmzet() - totalHPP() - totalOperasional();
}

function changeBalance(method, amount) {
  if (method === "cash") db.cash = num(db.cash) + amount;
  else db.bank = num(db.bank) + amount;
}

function productOptions() {
  return db.products.map(p => `
    <option value="${safe(p.id)}">
      ${safe(p.name)} - stok ${num(p.stock)} ${safe(p.unit)}
    </option>
  `).join("");
}

function saleUnitOptions(product) {
  if (!product) return `<option value="">Pilih satuan</option>`;

  const units = product.saleUnits || [
    { name: product.unit, factor: 1 }
  ];

  return units.map(u => `
    <option value="${safe(u.name)}" data-factor="${num(u.factor)}">
      ${safe(u.name)} (1 ${safe(u.name)} = ${num(u.factor)} ${safe(product.unit)})
    </option>
  `).join("");
}

function navigate(name) {
  currentPage = name;

  document.querySelectorAll("[data-page]").forEach(button => {
    button.classList.toggle("active", button.dataset.page === name);
  });

  const pages = {
    dashboard: dashboardPage,
    sales: salesPage,
    products: productsPage,
    reports: reportsPage,
    more: morePage,
    purchases: purchasesPage,
    pending: pendingPage,
    capital: capitalPage,
    expenses: expensesPage,
    sharing: sharingPage
  };

  (pages[name] || dashboardPage)();
}

document.addEventListener("click", event => {
  const nav = event.target.closest("[data-page]");
  if (nav) {
    navigate(nav.dataset.page);
    return;
  }

  if (event.target.closest("#addSaleRow")) {
    addSaleRow();
    return;
  }

  const remove = event.target.closest("[data-remove-sale]");
  if (remove) {
    const row = remove.closest(".sale-line");
    if (row) row.remove();
  }

  const register = event.target.closest("[data-register]");
  if (register) {
    navigate("products");
    const form = $("productForm");
    if (form) {
      form.elements.name.value = register.dataset.register;
      form.elements.mode.value = "new";
      toggleProductMode();
    }
  }

  if (event.target.closest("#settleSharing")) {
    settleSharing();
  }
});

document.addEventListener("change", event => {
  if (event.target.matches('[name="productId"]')) {
    const row = event.target.closest(".sale-line");
    if (row) updateSaleUnits(row);
  }
});


function dashboardPage() {
  setTitle("Dashboard", "Ringkasan aktivitas dan keuangan toko.");

  const date = today();
  const sales = db.sales.filter(x => x.date === date);

  const purchases = db.purchases.filter(x => x.date === date);
  const expenses = db.expenses.filter(x => x.date === date);

  const operational = expenses
    .filter(x => x.type === "Operasional")
    .reduce((s, x) => s + num(x.amount), 0);

  const prive = expenses
    .filter(x => x.type === "Prive")
    .reduce((s, x) => s + num(x.amount), 0);

  const purchaseTotal = purchases.reduce(
    (s, x) => s + num(x.total), 0
  );

  const totalExpense = operational + prive;
  const totalOutflow = purchaseTotal + totalExpense;

  const omzet = sales.reduce((s, x) => s + num(x.total), 0);
  const cash = num(db.cash);
  const bank = num(db.bank);
  const pending = getPendingItems();

  $("content").innerHTML = `
    <div class="summary-grid dashboard-summary-grid">
      ${stat("Omzet Hari Ini", rupiah(omzet), "↗", "green", "Penjualan hari ini")}
      ${stat("Total Omzet Keseluruhan", rupiah(totalOmzet()), "▤", "blue", "Sejak pembukuan dimulai")}
      ${stat("Pembelian Stok Hari Ini", rupiah(purchaseTotal), "＋", "orange", "Pembelian barang dagangan")}
      ${stat("Pengeluaran Operasional", rupiah(operational), "↘", "red", "Biaya operasional toko")}
      ${stat("Pengambilan Pribadi", rupiah(prive), "−", "orange", "Prive hari ini")}
      ${stat("TOTAL UANG KELUAR", rupiah(totalOutflow), "↘", "red", "Pembelian stok + seluruh pengeluaran")}
    </div>

    ${panel("TOTAL UANG YANG TERSEDIA", "Gabungan uang tunai dan QRIS.", `
      <div class="money-summary-grid">
        <div class="money-total">
          ${stat("TOTAL KESELURUHAN", rupiah(cash + bank), "", "green", "Total Cash + QRIS")}
        </div>
        <div class="money-subcards">
          ${stat("Cash", rupiah(cash), "", "orange", "Uang tunai")}
          ${stat("QRIS", rupiah(bank), "", "blue", "Saldo QRIS")}
        </div>
      </div>
    `)}

    ${panel("Menu Cepat", "Akses menu utama toko.", `
      <div class="quick-grid dashboard-quick-grid">
        <button class="quick-button" data-page="sales"><span>▣</span><strong>Penjualan</strong></button>
        <button class="quick-button" data-page="products"><span>▦</span><strong>Barang & Stok</strong></button>
        <button class="quick-button" data-page="reports"><span>▤</span><strong>Laporan</strong></button>
      </div>
    `)}

    <div class="content-grid">
      ${panel("Aktivitas Hari Ini", "Ringkasan pencatatan hari ini.", `
        <div class="info-row"><span>Catatan barang terjual</span><strong>${sales.length}</strong></div>
        <div class="info-row"><span>Omzet hari ini</span><strong class="positive">${rupiah(omzet)}</strong></div>
        <div class="info-row"><span>Pembelian stok</span><strong>${rupiah(purchaseTotal)}</strong></div>
        <div class="info-row"><span>Pengeluaran operasional</span><strong>${rupiah(operational)}</strong></div>
        <div class="info-row"><span>Pengambilan pribadi</span><strong>${rupiah(prive)}</strong></div>
        <div class="info-row"><span>Total uang keluar</span><strong>${rupiah(totalOutflow)}</strong></div>
        <div class="info-row"><span>Barang belum terdaftar</span><strong>${pending.length} jenis</strong></div>
      `)}
      ${panel("Informasi Persediaan", "Kondisi persediaan toko.", `
        <div class="info-row"><span>Jumlah produk</span><strong>${db.products.length}</strong></div>
        <div class="info-row"><span>Nilai persediaan</span><strong>${rupiah(stockValue())}</strong></div>
        <div class="info-row"><span>Riwayat pembelian</span><strong>${db.purchases.length}</strong></div>
      `)}
    </div>
  `;
}


function productsPage() {
  setTitle("Barang & Stok", "Atur satuan dasar dan konversi pembelian barang.");

  const rows = db.products.map(p => `
    <tr>
      <td><strong>${safe(p.name)}</strong></td>
      <td>${num(p.stock)} ${safe(p.unit)}</td>
      <td>${rupiah(p.cost)}</td>
      <td>${rupiah(p.sellPrice)}</td>
      <td>${safe(p.packName || "-")}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Tambah Barang atau Stok", "Tentukan satuan dasar dan faktor konversi pembelian.", `
      <form id="productForm" class="form-card">
        <div class="form-grid">
          ${selectField("Tindakan", "mode", `
            <option value="new">Daftarkan barang baru</option>
            <option value="restock">Tambah stok barang terdaftar</option>
          `)}

          <div class="field" id="existingField" style="display:none">
            <label>Pilih barang</label>
            <select name="productId">${productOptions()}</select>
          </div>

          <div id="newFields" class="field full">
            <div class="form-grid">
              ${field("Nama barang", "name", "text", "", "required placeholder='Contoh: Beras'")}
              ${field("Satuan dasar stok", "unit", "text", "", "required placeholder='liter, kg, pcs, bungkus'")}
              ${field("Satuan jual", "saleUnit", "text", "", "required placeholder='liter, 1/4 kg, butir'")}
              ${field("Konversi satuan jual ke satuan dasar", "saleFactor", "number", "1", "min='0.000001' step='any' required")}
              ${field("Harga jual per satuan jual", "sellPrice", "number", "0", "min='0'")}
            </div>
          </div>

          ${field("Nama satuan pembelian", "purchaseUnit", "text", "kemasan", "required placeholder='karung, dus, pak'")}
          ${field("Isi satuan pembelian ke satuan dasar", "purchaseFactor", "number", "1", "min='0.000001' step='any' required")}
          ${field("Jumlah satuan dibeli", "quantity", "number", "", "min='0.01' step='any' required")}
          ${field("Harga beli per satuan pembelian", "buyPrice", "number", "", "min='0' required")}

          ${selectField("Pembayaran", "method", `
            <option value="cash">Cash</option>
            <option value="bank">QRIS</option>
          `)}
        </div>

        <p class="hint">
          Contoh: beli 1 karung beras. Setelah diukur ternyata menjadi 31 liter.
          Satuan dasar = liter, satuan pembelian = karung, isi = 31.
          Jadi stok bertambah 31 liter.
        </p>

        <div class="btn-row"><button class="btn">Simpan Barang / Stok</button></div>
      </form>
    `)}

    ${panel("Data Barang", "Stok dihitung dalam satuan dasar.", rows ? `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Barang</th><th>Stok</th><th>Modal / Unit Dasar</th><th>Harga Jual</th><th>Kemasan Lama</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    ` : `<div class="empty">Belum ada barang terdaftar.</div>`)}
  `;

  $("productForm").elements.mode.addEventListener("change", toggleProductMode);
  toggleProductMode();
}

function toggleProductMode() {
  const form = $("productForm");
  if (!form) return;

  const isNew = form.elements.mode.value === "new";
  $("existingField").style.display = isNew ? "none" : "flex";
  $("newFields").style.display = isNew ? "block" : "none";

  if (!isNew) {
    const product = db.products.find(p => p.id === form.elements.productId.value);
    if (product) {
      form.elements.purchaseUnit.value = product.packName || "kemasan";
      form.elements.purchaseFactor.value = product.packContent || 1;
    }
  }
}

function addSaleRow() {
  const container = $("saleLines");
  if (!container) return;

  const row = document.createElement("div");
  row.className = "sale-line panel";

  row.innerHTML = `
    <div class="form-grid">
      ${selectField("Barang", "productId", `
        <option value="">Pilih barang</option>${productOptions()}
      `)}
      ${selectField("Satuan penjualan", "saleUnit", `<option value="">Pilih barang dahulu</option>`)}
      ${field("Jumlah terjual", "quantity", "number", "", "min='0.01' step='any' required")}
      ${field("Harga jual per satuan", "price", "number", "", "min='0' required")}
      ${selectField("Pembayaran", "method", `
        <option value="cash">Cash</option>
        <option value="bank">QRIS</option>
      `)}
    </div>
    <button type="button" class="btn secondary" data-remove-sale>Hapus baris</button>
  `;

  container.appendChild(row);
}

function updateSaleUnits(row) {
  const productId = row.querySelector('[name="productId"]').value;
  const product = db.products.find(p => p.id === productId);
  const select = row.querySelector('[name="saleUnit"]');

  if (!select) return;

  select.innerHTML = saleUnitOptions(product);

  if (product) {
    row.querySelector('[name="price"]').value = num(product.sellPrice);
  }
}

function salesPage() {
  setTitle("Penjualan", "Catat semua barang yang terjual dalam satu rekap harian.");

  const date = today();

  $("content").innerHTML = `
    ${panel("Rekap Penjualan Harian", "Tambahkan beberapa barang sekaligus sebelum menyimpan.", `
      <form id="salesForm" class="form-card">
        ${field("Tanggal penjualan", "date", "date", date, "required")}

        <div id="saleLines">
          <div class="sale-line panel">
            <div class="form-grid">
              ${selectField("Barang", "productId", `
                <option value="">Pilih barang</option>${productOptions()}
              `)}
              ${selectField("Satuan penjualan", "saleUnit", `<option value="">Pilih barang dahulu</option>`)}
              ${field("Jumlah terjual", "quantity", "number", "", "min='0.01' step='any' required")}
              ${field("Harga jual per satuan", "price", "number", "", "min='0' required")}
              ${selectField("Pembayaran", "method", `
                <option value="cash">Cash</option>
                <option value="bank">QRIS</option>
              `)}
            </div>
            <button type="button" class="btn secondary" data-remove-sale>Hapus baris</button>
          </div>
        </div>

        <div class="btn-row">
          <button type="button" class="btn secondary" id="addSaleRow">+ Tambah Barang</button>
          <button class="btn">Simpan Semua Penjualan</button>
        </div>
      </form>
    `)}

    ${panel("Riwayat Penjualan", "Pilih tanggal untuk melihat rekap penjualan.", `
      <div class="field" style="max-width:220px">
        <label>Lihat tanggal</label>
        <input type="date" id="salesDate" value="${date}">
      </div>
      <div id="salesTable">${dailySalesTable(date)}</div>
    `)}

    ${panel("Pencocokan Uang Aktual", "Bandingkan uang yang seharusnya diterima dengan uang yang dihitung.", `
      <form id="checkForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal", "date", "date", date, "required")}
          ${field("Cash aktual dari penjualan", "cashActual", "number", "", "min='0' required")}
          ${field("QRIS aktual dari penjualan", "bankActual", "number", "", "min='0' required")}
        </div>
        <div class="btn-row"><button class="btn">Simpan Pencocokan</button></div>
      </form>
      <div id="checkResult">${checkResult(date)}</div>
    `)}
  `;

  $("salesDate").addEventListener("change", e => {
    $("salesTable").innerHTML = dailySalesTable(e.target.value);
  });
}

function dailySalesTable(date) {
  const rows = db.sales.filter(x => x.date === date);

  if (!rows.length) {
    return `<div class="empty">Belum ada penjualan pada tanggal ini.</div>`;
  }

  const cash = rows.filter(x => x.method === "cash")
    .reduce((s, x) => s + num(x.total), 0);

  const bank = rows.filter(x => x.method === "bank")
    .reduce((s, x) => s + num(x.total), 0);

  return `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Barang</th><th>Jumlah</th><th>Pembayaran</th><th>Total</th></tr></thead>
        <tbody>
          ${rows.map(x => `
            <tr>
              <td>${safe(x.name)} ${x.registered ? "" : "<small>(Belum terdaftar)</small>"}</td>
              <td>${num(x.quantity)} ${safe(x.unit)}</td>
              <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
              <td><strong>${rupiah(x.total)}</strong></td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    <div class="info-row"><span>Penerimaan Cash</span><strong>${rupiah(cash)}</strong></div>
    <div class="info-row"><span>Penerimaan QRIS</span><strong>${rupiah(bank)}</strong></div>
    <div class="info-row"><span>Total Omzet</span><strong class="positive">${rupiah(cash + bank)}</strong></div>
  `;
}

function checkResult(date) {
  const check = db.dailyChecks.find(x => x.date === date);

  if (!check) {
    return `<div class="empty">Belum ada pencocokan uang pada tanggal ini.</div>`;
  }

  const rows = db.sales.filter(x => x.date === date);
  const cash = rows.filter(x => x.method === "cash")
    .reduce((s, x) => s + num(x.total), 0);
  const bank = rows.filter(x => x.method === "bank")
    .reduce((s, x) => s + num(x.total), 0);

  return `
    <div class="info-row"><span>Selisih Cash</span><strong>${rupiah(num(check.cashActual) - cash)}</strong></div>
    <div class="info-row"><span>Selisih QRIS</span><strong>${rupiah(num(check.bankActual) - bank)}</strong></div>
  `;
}

function getPendingItems() {
  const map = {};

  db.sales.filter(x => !x.registered).forEach(x => {
    const key = x.name.trim().toLowerCase();

    if (!map[key]) {
      map[key] = { name: x.name, unit: x.unit || "", quantity: 0, total: 0 };
    }

    map[key].quantity += num(x.quantity);
    map[key].total += num(x.total);
  });

  return Object.values(map);
}


function morePage() {
  setTitle("Lainnya", "Fitur tambahan pengelolaan toko.");

  $("content").innerHTML = `
    ${panel("Menu Tambahan", "Fitur pengelolaan toko.", `
      <div class="quick-grid">
        <button class="quick-button" data-page="purchases"><span>＋</span><strong>Pembelian Stok</strong></button>
        <button class="quick-button" data-page="pending"><span>▦</span><strong>Barang Belum Terdaftar</strong></button>
        <button class="quick-button" data-page="capital"><span>＋</span><strong>Modal & Saldo</strong></button>
        <button class="quick-button" data-page="expenses"><span>↘</span><strong>Pengeluaran</strong></button>
        <button class="quick-button" data-page="sharing"><span>◈</span><strong>Pembagian Keuntungan</strong></button>
      </div>
    `)}

    ${panel("Pengaturan Data", "Cadangkan atau reset pembukuan toko.", `
      <div class="form-actions">
        <button type="button" class="btn btn-secondary" id="backupData">
          Unduh Backup Data
        </button>
        <button type="button" class="btn btn-danger" id="resetData">
          Reset Semua Data
        </button>
      </div>
      <p class="muted">
        Selalu unduh backup sebelum melakukan reset.
      </p>
    `)}
  `;
}

function purchasesPage() {
  setTitle("Pembelian Stok", "Riwayat pembelian barang untuk persediaan toko.");

  const rows = db.purchases.slice().reverse().map(x => {
    const p = db.products.find(p => p.id === x.productId);

    return `
      <tr>
        <td>${dateText(x.date)}</td>
        <td>${safe(p?.name || "Barang")}</td>
        <td>${num(x.purchaseQuantity ?? x.quantity)} ${safe(x.purchaseUnit || p?.unit || "")}</td>
        <td>${num(x.quantity)} ${safe(p?.unit || "")}</td>
        <td>${rupiah(x.total)}</td>
        <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
      </tr>`;
  }).join("");

  $("content").innerHTML = `
    ${panel("Pembelian Barang", "Catat pembelian melalui menu Barang & Stok.", `
      <p>Setiap pembelian menambah stok dan memperbarui rata-rata modal per satuan dasar.</p>
      <button class="btn" data-page="products">Buka Barang & Stok</button>
    `)}
    ${panel("Riwayat Pembelian", "Jumlah pembelian asli dan hasil konversinya.", rows ? `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tanggal</th><th>Barang</th><th>Dibeli</th><th>Stok Dasar</th><th>Total Beli</th><th>Metode</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    ` : `<div class="empty">Belum ada pembelian.</div>`)}
  `;
}

function pendingPage() {
  setTitle("Barang Belum Terdaftar", "Barang yang terjual tetapi belum masuk data stok.");

  const items = getPendingItems();

  $("content").innerHTML = panel(
    "Daftar Barang", "Penjualan barang ini tetap masuk ke omzet.",
    items.length ? `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Nama Barang</th><th>Terjual</th><th>Omzet</th><th>Aksi</th></tr></thead>
          <tbody>
            ${items.map(x => `
              <tr>
                <td>${safe(x.name)}</td>
                <td>${x.quantity} ${safe(x.unit)}</td>
                <td>${rupiah(x.total)}</td>
                <td><button class="btn secondary" data-register="${safe(x.name)}">Daftarkan</button></td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      <p class="hint">Pendaftaran tidak membuat penjualan lama tercatat dua kali.</p>
    ` : `<div class="empty">Tidak ada barang yang belum terdaftar.</div>`
  );
}

function capitalPage() {
  setTitle("Modal & Saldo", "Catat uang modal yang masuk ke toko.");

  const rows = db.capital.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date)}</td>
      <td>${safe(x.note || "Modal")}</td>
      <td>${rupiah(x.amount)}</td>
      <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Saldo Saat Ini", "Posisi uang yang tercatat.", `
      <div class="summary-grid">
        ${stat("TOTAL KESELURUHAN", rupiah(num(db.cash) + num(db.bank)), "", "green", "Cash + QRIS")}
        ${stat("Cash", rupiah(db.cash), "", "orange", "Uang tunai")}
        ${stat("QRIS", rupiah(db.bank), "", "blue", "Saldo digital")}
      </div>
    `)}
    ${panel("Tambah Modal", "Catat uang yang dimasukkan sebagai modal toko.", `
      <form id="capitalForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal", "date", "date", today(), "required")}
          ${field("Keterangan", "note", "text", "", "placeholder='Modal awal toko'")}
          ${field("Jumlah modal", "amount", "number", "", "min='1' required")}
          ${selectField("Masuk ke", "method", `
            <option value="cash">Cash</option>
            <option value="bank">QRIS</option>
          `)}
        </div>
        <div class="btn-row"><button class="btn">Simpan Modal</button></div>
      </form>
    `)}
    ${panel("Riwayat Modal", "Daftar modal yang pernah dimasukkan.", rows ? `
      <div class="table-wrap">
        <table><thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jumlah</th><th>Metode</th></tr></thead>
        <tbody>${rows}</tbody></table>
      </div>
    ` : `<div class="empty">Belum ada catatan modal.</div>`)}
  `;
}

function expensesPage() {
  setTitle("Pengeluaran", "Pisahkan biaya operasional dan pengambilan pribadi.");

  const rows = db.expenses.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date)}</td>
      <td>${safe(x.category || x.note || "-")}</td>
      <td>${safe(x.type)}</td>
      <td>${rupiah(x.amount)}</td>
      <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Catat Pengeluaran", "Operasional mengurangi laba. Prive bukan biaya operasional.", `
      <form id="expenseForm" class="form-card">
        <div class="form-grid">
          ${field("Tanggal", "date", "date", today(), "required")}
          ${selectField("Kategori", "category", `
            <option value="Token Listrik">Token Listrik</option>
            <option value="Keperluan Toko">Keperluan Toko</option>
            <option value="Transportasi">Transportasi</option>
            <option value="Lainnya">Lainnya</option>
          `)}
          ${field("Keterangan", "note", "text", "", "placeholder='Keterangan tambahan'")}
          ${selectField("Jenis", "type", `
            <option value="Operasional">Operasional toko</option>
            <option value="Prive">Pengambilan pribadi</option>
          `)}
          ${field("Jumlah", "amount", "number", "", "min='1' required")}
          ${selectField("Dibayar dari", "method", `
            <option value="cash">Cash</option>
            <option value="bank">QRIS</option>
          `)}
        </div>
        <div class="btn-row"><button class="btn">Simpan Pengeluaran</button></div>
      </form>
    `)}
    ${panel("Riwayat Pengeluaran", "Seluruh pengeluaran yang pernah dicatat.", rows ? `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Tanggal</th><th>Kategori</th><th>Jenis</th><th>Jumlah</th><th>Metode</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    ` : `<div class="empty">Belum ada pengeluaran.</div>`)}
  `;
}


function reportsPage() {
  setTitle("Laporan", "Ringkasan omzet, pembelian, pengeluaran, dan keuntungan toko.");

  const omzet = totalOmzet();
  const cogs = totalHPP();
  const operational = totalOperasional();
  const gross = omzet - cogs;
  const net = gross - operational;

  const purchaseTotal = db.purchases.reduce(
    (s, x) => s + num(x.total), 0
  );

  const prive = db.expenses
    .filter(x => x.type === "Prive")
    .reduce((s, x) => s + num(x.amount), 0);

  const allExpenses = db.expenses.reduce(
    (s, x) => s + num(x.amount), 0
  );

  const totalOutflow = purchaseTotal + allExpenses;

  $("content").innerHTML = `
    ${panel("Ringkasan Keuangan", "Akumulasi seluruh transaksi yang sudah dicatat.", `
      <div class="summary-grid">
        ${stat("Total Omzet", rupiah(omzet), "↗", "green", "Seluruh penjualan")}
        ${stat("Total HPP", rupiah(cogs), "▦", "blue", "Modal barang terjual")}
        ${stat("Laba Kotor", rupiah(gross), "◈", "orange", "Omzet dikurangi HPP")}
        ${stat("Laba Bersih", rupiah(net), "✓", "green", "Setelah biaya operasional")}
      </div>

      <h3>Rincian Uang Keluar</h3>
      <div class="info-row"><span>Pembelian stok</span><strong>${rupiah(purchaseTotal)}</strong></div>
      <div class="info-row"><span>Pengeluaran operasional</span><strong>${rupiah(operational)}</strong></div>
      <div class="info-row"><span>Pengambilan pribadi</span><strong>${rupiah(prive)}</strong></div>
      <div class="info-row"><span>Total uang keluar</span><strong>${rupiah(totalOutflow)}</strong></div>

      <h3>Posisi Uang dan Persediaan</h3>
      <div class="info-row"><span>Uang Cash</span><strong>${rupiah(db.cash)}</strong></div>
      <div class="info-row"><span>Saldo QRIS</span><strong>${rupiah(db.bank)}</strong></div>
      <div class="info-row"><span>Total uang tersedia</span><strong>${rupiah(num(db.cash) + num(db.bank))}</strong></div>
      <div class="info-row"><span>Nilai stok saat ini</span><strong>${rupiah(stockValue())}</strong></div>

      <p class="hint">
        Laba bersih = omzet - HPP barang terjual - biaya operasional.
        Pembelian stok tidak langsung mengurangi laba karena modal barang
        dihitung sebagai HPP ketika barang terjual. Prive juga tidak
        mengurangi laba.
      </p>

      <button class="btn" data-page="sharing">Lihat Pembagian Keuntungan</button>
    `)}
  `;
}


function dateOffset(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return todayFromDate(d);
}

function todayFromDate(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function periodProfit(start, end) {
  const sales = db.sales.filter(x => x.date >= start && x.date <= end);
  const expenses = db.expenses.filter(
    x => x.type === "Operasional" && x.date >= start && x.date <= end
  );

  const omzet = sales.reduce((s, x) => s + num(x.total), 0);
  const hpp = sales.reduce((s, x) => s + num(x.cogs), 0);
  const biaya = expenses.reduce((s, x) => s + num(x.amount), 0);

  return { omzet, hpp, biaya, net: omzet - hpp - biaya };
}

function sharingPage() {
  setTitle("Pembagian Keuntungan", "Pembagian laba bersih dengan perbandingan 50:50.");

  const start = dateOffset(6);
  const end = today();
  const profit = periodProfit(start, end);
  const myShare = Math.max(0, profit.net) / 2;
  const grandmaShare = Math.max(0, profit.net) / 2;

  const rows = db.profitShares.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.start)} s/d ${dateText(x.end)}</td>
      <td>${rupiah(x.net)}</td>
      <td>${rupiah(x.myShare)}</td>
      <td>${rupiah(x.grandmaShare)}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `
    ${panel("Perhitungan 7 Hari Terakhir", `${dateText(start)} sampai ${dateText(end)}.`, `
      <div class="summary-grid">
        ${stat("Omzet Periode", rupiah(profit.omzet), "", "green", "Penjualan")}
        ${stat("HPP", rupiah(profit.hpp), "", "blue", "Modal barang terjual")}
        ${stat("Biaya Operasional", rupiah(profit.biaya), "", "red", "Pengeluaran toko")}
        ${stat("Laba Bersih", rupiah(profit.net), "", "green", "Omzet - HPP - biaya")}
      </div>
      <div class="info-row"><span>Bagian kamu (50%)</span><strong>${rupiah(myShare)}</strong></div>
      <div class="info-row"><span>Bagian nenek (50%)</span><strong>${rupiah(grandmaShare)}</strong></div>
      <p class="hint">Catatan pembagian tidak otomatis mengurangi saldo Cash atau QRIS.</p>
      <button class="btn" id="settleSharing">Catat Pembagian Periode Ini</button>
    `)}
    ${panel("Riwayat Pembagian", "Periode yang sudah dicatat.", rows ? `
      <div class="table-wrap">
        <table>
          <thead><tr><th>Periode</th><th>Laba Bersih</th><th>Bagian Kamu</th><th>Bagian Nenek</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    ` : `<div class="empty">Belum ada pembagian keuntungan yang dicatat.</div>`)}
  `;
}

function settleSharing() {
  const start = dateOffset(6);
  const end = today();

  const exists = db.profitShares.some(x => x.start === start && x.end === end);
  if (exists) {
    alert("Pembagian untuk periode ini sudah pernah dicatat.");
    return;
  }

  const profit = periodProfit(start, end);

  if (profit.net <= 0) {
    alert("Belum ada laba bersih positif untuk dibagikan.");
    return;
  }

  db.profitShares.push({
    id: id(),
    start,
    end,
    omzet: profit.omzet,
    hpp: profit.hpp,
    biaya: profit.biaya,
    net: profit.net,
    myShare: profit.net / 2,
    grandmaShare: profit.net / 2,
    createdAt: today()
  });

  save();
  sharingPage();
  alert("Pembagian keuntungan berhasil dicatat.");
}

function formObject(form) {
  return Object.fromEntries(new FormData(form).entries());
}

$("content").addEventListener("submit", event => {
  const form = event.target;
  if (!form.matches("form")) return;

  event.preventDefault();
  const data = formObject(form);

  if (form.id === "capitalForm") {
    const amount = num(data.amount);
    if (amount <= 0) return alert("Masukkan jumlah modal yang benar.");

    changeBalance(data.method, amount);

    db.capital.push({
      id: id(),
      date: data.date,
      note: data.note,
      amount,
      method: data.method
    });

    save();
    navigate("capital");
    return;
  }

  if (form.id === "productForm") {
    const packCount = num(data.quantity);
    const buyPrice = num(data.buyPrice);
    const factor = num(data.purchaseFactor);

    if (packCount <= 0 || buyPrice < 0 || factor <= 0) {
      return alert("Periksa jumlah, harga, dan konversi pembelian.");
    }

    if (!data.purchaseUnit.trim()) {
      return alert("Masukkan nama satuan pembelian.");
    }

    let product;
    let baseQuantity;

    if (data.mode === "new") {
      const saleFactor = num(data.saleFactor);

      if (!data.name.trim() || !data.unit.trim() ||
          !data.saleUnit.trim() || saleFactor <= 0) {
        return alert("Lengkapi nama barang dan satuan dengan benar.");
      }

      baseQuantity = packCount * factor;

      product = {
        id: id(),
        name: data.name.trim(),
        unit: data.unit.trim(),
        packName: data.purchaseUnit.trim(),
        packContent: factor,
        stock: baseQuantity,
        cost: baseQuantity > 0 ? (packCount * buyPrice) / baseQuantity : 0,
        sellPrice: num(data.sellPrice),
        saleUnits: [
          { name: data.unit.trim(), factor: 1 },
          {
            name: data.saleUnit.trim(),
            factor: saleFactor
          }
        ]
      };

      // Jika satuan jual sama dengan satuan dasar, tidak perlu duplikat.
      product.saleUnits = product.saleUnits.filter((u, i, arr) =>
        arr.findIndex(v => v.name.toLowerCase() === u.name.toLowerCase()) === i
      );

      db.products.push(product);
    } else {
      product = db.products.find(p => p.id === data.productId);
      if (!product) return alert("Pilih barang terlebih dahulu.");

      baseQuantity = packCount * factor;

      const oldValue = num(product.stock) * num(product.cost);
      const newStock = num(product.stock) + baseQuantity;
      const purchaseTotal = packCount * buyPrice;

      product.cost = newStock > 0
        ? (oldValue + purchaseTotal) / newStock
        : 0;

      product.stock = newStock;
      product.packName = data.purchaseUnit.trim();
      product.packContent = factor;
    }

    const total = packCount * buyPrice;

    db.purchases.push({
      id: id(),
      date: today(),
      productId: product.id,
      purchaseQuantity: packCount,
      purchaseUnit: data.purchaseUnit.trim(),
      conversionFactor: factor,
      quantity: baseQuantity,
      total,
      method: data.method
    });

    changeBalance(data.method, -total);
    save();
    navigate("products");
    return;
  }

  if (form.id === "salesForm") {
    const date = data.date;
    const lines = [...form.querySelectorAll(".sale-line")];

    if (!lines.length) return alert("Tambahkan barang yang terjual.");

    const newSales = [];
    const requiredStock = {};

    for (const line of lines) {
      const productId = line.querySelector('[name="productId"]').value;
      const unitSelect = line.querySelector('[name="saleUnit"]');
      const unitName = unitSelect.value;
      const selectedOption = unitSelect.selectedOptions[0];

      const factor = num(selectedOption?.dataset.factor);
      const quantity = num(line.querySelector('[name="quantity"]').value);
      const price = num(line.querySelector('[name="price"]').value);
      const method = line.querySelector('[name="method"]').value;

      const product = db.products.find(p => p.id === productId);

      if (!product || !unitName || factor <= 0) {
        return alert("Pilih barang dan satuan penjualan pada semua baris.");
      }

      if (quantity <= 0 || price < 0) {
        return alert("Periksa jumlah dan harga penjualan.");
      }

      const baseQuantity = quantity * factor;
      requiredStock[product.id] = num(requiredStock[product.id]) + baseQuantity;

      newSales.push({
        id: id(),
        date,
        productId: product.id,
        name: product.name,
        unit: unitName,
        baseUnit: product.unit,
        conversionFactor: factor,
        quantity,
        baseQuantity,
        price,
        total: quantity * price,
        cogs: baseQuantity * num(product.cost),
        method,
        registered: true
      });
    }

    for (const productId in requiredStock) {
      const product = db.products.find(p => p.id === productId);

      if (requiredStock[productId] > num(product.stock)) {
        return alert(
          `Stok ${product.name} tidak mencukupi. ` +
          `Tersedia ${product.stock} ${product.unit}.`
        );
      }
    }

    newSales.forEach(sale => {
      const product = db.products.find(p => p.id === sale.productId);

      product.stock -= sale.baseQuantity;

      // Penjualan bertanggal lampau tidak mengubah saldo hari ini.
      if (date === today()) {
        changeBalance(sale.method, sale.total);
      }

      db.sales.push(sale);
    });

    save();
    navigate("sales");
    return;
  }

  if (form.id === "checkForm") {
    const check = {
      date: data.date,
      cashActual: num(data.cashActual),
      bankActual: num(data.bankActual)
    };

    const old = db.dailyChecks.find(x => x.date === data.date);
    if (old) Object.assign(old, check);
    else db.dailyChecks.push(check);

    save();
    navigate("sales");
    return;
  }

  if (form.id === "expenseForm") {
    const amount = num(data.amount);
    if (amount <= 0) return alert("Masukkan jumlah pengeluaran.");

    db.expenses.push({
      id: id(),
      date: data.date,
      category: data.category,
      note: data.note,
      type: data.type,
      amount,
      method: data.method
    });

    // Pengeluaran historis tidak mengubah saldo hari ini.
    if (data.date === today()) {
      changeBalance(data.method, -amount);
    }

    save();
    navigate("expenses");
  }
});

updateHeader();
navigate("dashboard");

document.addEventListener("click", function(e) {
  if (e.target.closest("#backupData")) {
    const backup = JSON.stringify(db, null, 2);
    const blob = new Blob([backup], {
      type: "application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "backup-pembukuan-toko.json";
    link.click();

    URL.revokeObjectURL(url);
    alert("Backup data berhasil dibuat.");
  }

  if (e.target.closest("#resetData")) {
    const confirmation = prompt(
      "PERINGATAN! Semua data pembukuan akan dihapus.\n\nKetik RESET untuk melanjutkan:"
    );

    if (confirmation !== "RESET") {
      alert("Reset dibatalkan. Data tetap aman.");
      return;
    }

    const secondConfirmation = confirm(
      "Apakah Anda yakin sudah menyimpan backup dan ingin menghapus seluruh data?"
    );

    if (!secondConfirmation) return;

    db = {
      products: [],
      sales: [],
      purchases: [],
      expenses: [],
      capital: [],
      dailyChecks: [],
      profitShares: [],
      cash: 0,
      bank: 0
    };

    save();

    alert("Semua data pembukuan berhasil direset.");

    navigate("dashboard");
  }
});
