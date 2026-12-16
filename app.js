
const KEY = "warungManagerData";

const emptyDB = {
  products: [],
  sales: [],
  purchases: [],
  expenses: [],
  capital: [],
  dailyChecks: [],
  cash: 0,
  bank: 0
};

let db;

try {
  const old = JSON.parse(localStorage.getItem(KEY) || "null");
  db = { ...emptyDB, ...(old || {}) };
  ["products", "sales", "purchases", "expenses", "capital", "dailyChecks"]
    .forEach(k => {
      if (!Array.isArray(db[k])) db[k] = [];
    });
} catch {
  db = structuredClone(emptyDB);
}

let currentPage = "dashboard";
let draftProductName = "";

const rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const number = n => Number(n || 0);
const today = () => {
  const d = new Date();
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
};

const el = id => document.getElementById(id);

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  updateDashboard();
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[c]);
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function ensureMenu() {
  const nav = document.querySelector(".menu");
  if (!nav) return;

  nav.innerHTML = `
    <button onclick="showPage('dashboard')">Dashboard</button>
    <button onclick="showPage('capital')">Modal & Saldo</button>
    <button onclick="showPage('products')">Barang & Stok</button>
    <button onclick="showPage('sales')">Rekap Penjualan</button>
    <button onclick="showPage('pending')">Barang Belum Terdaftar</button>
    <button onclick="showPage('expenses')">Pengeluaran</button>
    <button onclick="showPage('reports')">Laporan</button>
  `;
}

function updateDashboard() {
  const date = today();
  const sales = db.sales.filter(x => x.date === date);
  const expenses = db.expenses.filter(x =>
    x.date === date && x.type === "Operasional"
  );

  const totalSales = sales.reduce((s, x) => s + number(x.total), 0);
  const totalExpenses = expenses.reduce((s, x) => s + number(x.amount), 0);

  if (el("todaySales")) el("todaySales").textContent = rupiah(totalSales);
  if (el("todayExpenses")) el("todayExpenses").textContent = rupiah(totalExpenses);
  if (el("productCount")) el("productCount").textContent = db.products.length;
}

function page(title, description, content) {
  el("content").innerHTML = `
    <h2>${title}</h2>
    <p>${description}</p>
    ${content}
  `;
}

function showPage(name) {
  currentPage = name;
  updateDashboard();

  if (name === "dashboard") return dashboardPage();
  if (name === "capital") return capitalPage();
  if (name === "products") return productsPage();
  if (name === "sales") return salesPage();
  if (name === "pending") return pendingPage();
  if (name === "expenses") return expensesPage();
  if (name === "reports") return reportsPage();
}

function dashboardPage() {
  const date = today();
  const sales = db.sales.filter(x => x.date === date);
  const omzet = sales.reduce((s, x) => s + number(x.total), 0);
  const pending = getPendingItems();

  page(
    "Dashboard Warung",
    "Ringkasan kondisi keuangan dan stok warung.",
    `
      <div class="summary">
        <div class="card"><span>Omzet Hari Ini</span><strong>${rupiah(omzet)}</strong></div>
        <div class="card"><span>Saldo Cash</span><strong>${rupiah(db.cash)}</strong></div>
        <div class="card"><span>Saldo QRIS</span><strong>${rupiah(db.bank)}</strong></div>
        <div class="card"><span>Jumlah Produk</span><strong>${db.products.length}</strong></div>
        <div class="card"><span>Barang Belum Terdaftar</span><strong>${pending.length}</strong></div>
      </div>
      <h3>Aktivitas Hari Ini</h3>
      <p>Jumlah catatan penjualan: ${sales.length}</p>
      <p>Barang belum terdaftar: ${pending.length} jenis</p>
      <button onclick="showPage('sales')">Mulai Rekap Penjualan</button>
    `
  );
}

function capitalPage() {
  page(
    "Modal & Saldo",
    "Catat modal yang masuk ke warung. Pilih apakah uang masuk ke cash atau QRIS.",
    `
      <form id="capitalForm">
        <label>Tanggal</label>
        <input type="date" name="date" value="${today()}" required>
        <label>Keterangan</label>
        <input name="note" placeholder="Contoh: Modal awal warung">
        <label>Jumlah modal</label>
        <input type="number" name="amount" min="1" required>
        <label>Masuk ke</label>
        <select name="method">
          <option value="cash">Cash</option>
          <option value="bank">QRIS / Saldo</option>
        </select>
        <button type="submit">Simpan Modal</button>
      </form>
      <h3>Saldo Saat Ini</h3>
      <p>Cash: <b>${rupiah(db.cash)}</b></p>
      <p>QRIS: <b>${rupiah(db.bank)}</b></p>
      <h3>Riwayat Modal</h3>
      ${db.capital.slice().reverse().map(x => `
        <p>${safe(x.date)} — ${safe(x.note || "Modal")} — ${rupiah(x.amount)} (${x.method === "cash" ? "Cash" : "QRIS"})</p>
      `).join("") || "<p>Belum ada catatan modal.</p>"}
    `
  );
}

function productsPage() {
  const options = db.products.map(p =>
    `<option value="${safe(p.id)}">${safe(p.name)} (${number(p.stock)} ${safe(p.unit)})</option>`
  ).join("");

  page(
    "Barang & Stok",
    "Satu menu untuk menambahkan barang baru maupun menambah stok barang yang sudah terdaftar.",
    `
      <form id="productForm">
        <label>Pilih tindakan</label>
        <select name="mode" id="productMode">
          <option value="new">Barang baru</option>
          <option value="restock">Tambah stok barang yang sudah ada</option>
        </select>

        <div id="existingProductField" style="display:none">
          <label>Pilih barang</label>
          <select name="productId">${options}</select>
        </div>

        <div id="newProductFields">
          <label>Nama barang</label>
          <input name="name" value="${safe(draftProductName)}" placeholder="Contoh: Indomie goreng">
          <label>Satuan stok terkecil</label>
          <input name="unit" placeholder="Contoh: bungkus, batang, butir">
          <label>Isi per kemasan pembelian</label>
          <input type="number" name="packContent" min="1" value="1">
          <small>Contoh: 1 dus berisi 40 bungkus, isi per kemasan = 40.</small>
          <label>Nama kemasan pembelian</label>
          <input name="packName" placeholder="Contoh: dus, krat, pak">
          <label>Harga jual per satuan terkecil</label>
          <input type="number" name="sellPrice" min="0">
        </div>

        <label>Jumlah kemasan dibeli</label>
        <input type="number" name="quantity" min="0.01" step="any" required>
        <label>Harga beli per kemasan</label>
        <input type="number" name="buyPrice" min="0" required>
        <label>Dibayar menggunakan</label>
        <select name="method">
          <option value="cash">Cash</option>
          <option value="bank">QRIS / Saldo</option>
        </select>
        <button type="submit">Simpan Barang / Stok</button>
      </form>

      <h3>Data Barang</h3>
      ${productTable()}
    `
  );

  const mode = el("productMode");
  if (mode) mode.addEventListener("change", toggleProductFields);
  toggleProductFields();
}

function toggleProductFields() {
  const mode = el("productMode")?.value;
  const existing = el("existingProductField");
  const fresh = el("newProductFields");
  if (existing) existing.style.display = mode === "restock" ? "block" : "none";
  if (fresh) fresh.style.display = mode === "new" ? "block" : "none";
}

function productTable() {
  if (!db.products.length) return "<p>Belum ada barang terdaftar.</p>";

  return `
    <div style="overflow-x:auto">
      <table>
        <tr><th>Barang</th><th>Stok</th><th>Modal rata-rata</th><th>Harga jual</th></tr>
        ${db.products.map(p => `
          <tr>
            <td>${safe(p.name)}</td>
            <td>${number(p.stock)} ${safe(p.unit)}</td>
            <td>${rupiah(p.cost)}</td>
            <td>${rupiah(p.sellPrice)}</td>
          </tr>
        `).join("")}
      </table>
    </div>
  `;
}

function salesPage() {
  const options = db.products.map(p =>
    `<option value="${safe(p.id)}">${safe(p.name)} — stok ${number(p.stock)} ${safe(p.unit)}</option>`
  ).join("");

  page(
    "Rekap Penjualan Harian",
    "Masukkan barang yang terjual. Barang yang belum terdaftar tetap masuk ke total omzet.",
    `
      <form id="salesForm">
        <label>Tanggal penjualan</label>
        <input type="date" name="date" value="${today()}" required>

        <label>Status barang</label>
        <select name="status" id="saleStatus">
          <option value="registered">Barang sudah terdaftar</option>
          <option value="unknown">Barang belum terdaftar</option>
        </select>

        <div id="registeredSaleField">
          <label>Pilih barang</label>
          <select name="productId">${options}</select>
        </div>

        <div id="unknownSaleField" style="display:none">
          <label>Nama barang</label>
          <input name="unknownName" placeholder="Contoh: Telur ayam">
          <label>Satuan</label>
          <input name="unknownUnit" placeholder="Contoh: butir, batang, bungkus">
        </div>

        <label>Jumlah terjual</label>
        <input type="number" name="quantity" min="0.01" step="any" required>

        <label>Harga jual per satuan</label>
        <input type="number" name="price" min="0" required>

        <label>Metode pembayaran</label>
        <select name="method">
          <option value="cash">Cash</option>
          <option value="bank">QRIS / Saldo</option>
        </select>
        <button type="submit">Simpan Penjualan</button>
      </form>

      <h3>Rekap tanggal ${today()}</h3>
      ${dailySalesTable(today())}

      <h3>Pencocokan Uang Aktual</h3>
      <p>Isi jumlah uang yang benar-benar Anda hitung setelah rekap selesai.</p>
      <form id="checkForm">
        <label>Tanggal</label>
        <input type="date" name="date" value="${today()}" required>
        <label>Cash aktual di tangan</label>
        <input type="number" name="cashActual" min="0" required>
        <label>Saldo QRIS aktual</label>
        <input type="number" name="bankActual" min="0" required>
        <button type="submit">Cocokkan Uang</button>
      </form>
      ${checkResult(today())}
    `
  );

  const status = el("saleStatus");
  if (status) status.addEventListener("change", toggleSaleFields);
  toggleSaleFields();
}

function toggleSaleFields() {
  const unknown = el("saleStatus")?.value === "unknown";
  if (el("registeredSaleField")) el("registeredSaleField").style.display = unknown ? "none" : "block";
  if (el("unknownSaleField")) el("unknownSaleField").style.display = unknown ? "block" : "none";
}

function dailySalesTable(date) {
  const rows = db.sales.filter(x => x.date === date);
  if (!rows.length) return "<p>Belum ada penjualan pada tanggal ini.</p>";

  const total = rows.reduce((s, x) => s + number(x.total), 0);
  const cash = rows.filter(x => x.method === "cash").reduce((s, x) => s + number(x.total), 0);
  const bank = rows.filter(x => x.method === "bank").reduce((s, x) => s + number(x.total), 0);

  return `
    <div style="overflow-x:auto">
      <table>
        <tr><th>Barang</th><th>Jumlah</th><th>Pembayaran</th><th>Total</th></tr>
        ${rows.map(x => `
          <tr>
            <td>${safe(x.name)} ${x.registered ? "" : "(Belum terdaftar)"}</td>
            <td>${number(x.quantity)} ${safe(x.unit || "")}</td>
            <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
            <td>${rupiah(x.total)}</td>
          </tr>
        `).join("")}
      </table>
    </div>
    <p>Cash seharusnya: <b>${rupiah(cash)}</b></p>
    <p>QRIS seharusnya: <b>${rupiah(bank)}</b></p>
    <p>Total omzet: <b>${rupiah(total)}</b></p>
  `;
}

function checkResult(date) {
  const check = db.dailyChecks.find(x => x.date === date);
  if (!check) return "<p>Belum ada pencocokan uang untuk tanggal ini.</p>";

  const rows = db.sales.filter(x => x.date === date);
  const expectedCash = rows.filter(x => x.method === "cash").reduce((s, x) => s + number(x.total), 0);
  const expectedBank = rows.filter(x => x.method === "bank").reduce((s, x) => s + number(x.total), 0);

  return `
    <h4>Hasil Pencocokan</h4>
    <p>Selisih cash: <b>${rupiah(number(check.cashActual) - expectedCash)}</b></p>
    <p>Selisih QRIS: <b>${rupiah(number(check.bankActual) - expectedBank)}</b></p>
  `;
}

function getPendingItems() {
  const map = {};

  db.sales.filter(x => !x.registered).forEach(x => {
    const key = x.name.trim().toLowerCase();
    if (!map[key]) {
      map[key] = { name: x.name, unit: x.unit || "", quantity: 0, total: 0 };
    }
    map[key].quantity += number(x.quantity);
    map[key].total += number(x.total);
  });

  return Object.values(map);
}

function pendingPage() {
  const items = getPendingItems();

  page(
    "Barang Belum Terdaftar",
    "Barang yang sudah terjual tetapi belum mempunyai data stok dan harga modal.",
    items.length ? `
      <div style="overflow-x:auto">
        <table>
          <tr><th>Nama barang</th><th>Jumlah terjual</th><th>Total penjualan</th><th>Aksi</th></tr>
          ${items.map(x => `
            <tr>
              <td>${safe(x.name)}</td>
              <td>${x.quantity} ${safe(x.unit)}</td>
              <td>${rupiah(x.total)}</td>
              <td><button onclick="registerPending('${safe(x.name).replace(/'/g, "\\'")}')">Daftarkan</button></td>
            </tr>
          `).join("")}
        </table>
      </div>
      <p>Penjualan barang-barang ini sudah masuk omzet dan tidak akan dihitung ulang ketika didaftarkan.</p>
    ` : "<p>Tidak ada barang yang belum terdaftar.</p>"
  );
}

function registerPending(name) {
  draftProductName = name;
  showPage("products");
}

function expensesPage() {
  page(
    "Pengeluaran",
    "Pisahkan biaya operasional warung dari pengambilan uang pribadi.",
    `
      <form id="expenseForm">
        <label>Tanggal</label>
        <input type="date" name="date" value="${today()}" required>
        <label>Keterangan</label>
        <input name="note" placeholder="Contoh: Listrik, transportasi">
        <label>Jenis</label>
        <select name="type">
          <option value="Operasional">Operasional warung</option>
          <option value="Prive">Pengambilan pribadi</option>
        </select>
        <label>Jumlah</label>
        <input type="number" name="amount" min="1" required>
        <label>Dibayar dari</label>
        <select name="method">
          <option value="cash">Cash</option>
          <option value="bank">QRIS / Saldo</option>
        </select>
        <button type="submit">Simpan Pengeluaran</button>
      </form>
      <h3>Riwayat Pengeluaran</h3>
      ${db.expenses.slice().reverse().map(x => `
        <p>${safe(x.date)} — ${safe(x.note)} — ${safe(x.type)} — ${rupiah(x.amount)}</p>
      `).join("") || "<p>Belum ada pengeluaran.</p>"}
    `
  );
}

function reportsPage() {
  const omzet = db.sales.reduce((s, x) => s + number(x.total), 0);
  const cogs = db.sales.reduce((s, x) => s + number(x.cogs), 0);
  const operational = db.expenses
    .filter(x => x.type === "Operasional")
    .reduce((s, x) => s + number(x.amount), 0);
  const gross = omzet - cogs;
  const net = gross - operational;

  page(
    "Laporan Warung",
    "Ringkasan seluruh catatan sejak pembukuan dimulai.",
    `
      <p>Total omzet: <b>${rupiah(omzet)}</b></p>
      <p>HPP barang terdaftar: <b>${rupiah(cogs)}</b></p>
      <p>Laba kotor sementara: <b>${rupiah(gross)}</b></p>
      <p>Pengeluaran operasional: <b>${rupiah(operational)}</b></p>
      <p>Perkiraan laba bersih: <b>${rupiah(net)}</b></p>
      <hr>
      <p>Saldo cash: <b>${rupiah(db.cash)}</b></p>
      <p>Saldo QRIS: <b>${rupiah(db.bank)}</b></p>
      <p>Nilai stok saat ini (berdasarkan modal rata-rata): <b>${rupiah(
        db.products.reduce((s, p) => s + number(p.stock) * number(p.cost), 0)
      )}</b></p>
      <p><small>Keuntungan barang belum terdaftar belum masuk perhitungan laba sampai harga modalnya dilengkapi.</small></p>
    `
  );
}

function changeBalance(method, amount) {
  if (method === "cash") db.cash += amount;
  else db.bank += amount;
}

function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

el("content").addEventListener("submit", event => {
  const form = event.target;
  const data = formData(form);

  if (form.id === "capitalForm") {
    event.preventDefault();
    const amount = number(data.amount);
    changeBalance(data.method, amount);
    db.capital.push({
      id: newId(),
      date: data.date,
      note: data.note,
      amount,
      method: data.method
    });
    save();
    showPage("capital");
  }

  if (form.id === "productForm") {
    event.preventDefault();

    const packCount = number(data.quantity);
    const packContent = data.mode === "new" ? Math.max(1, number(data.packContent)) : 1;
    const quantity = packCount * packContent;
    const buyTotal = packCount * number(data.buyPrice);

    if (data.mode === "new") {
      const product = {
        id: newId(),
        name: data.name.trim(),
        unit: data.unit.trim(),
        packName: data.packName,
        stock: quantity,
        cost: buyTotal / quantity,
        sellPrice: number(data.sellPrice)
      };

      if (!product.name || !product.unit) {
        alert("Nama barang dan satuan wajib diisi.");
        return;
      }

      db.products.push(product);
      db.purchases.push({
        id: newId(),
        date: today(),
        productId: product.id,
        quantity,
        total: buyTotal,
        method: data.method
      });
    } else {
      const product = db.products.find(p => p.id === data.productId);
      if (!product) {
        alert("Pilih barang terlebih dahulu.");
        return;
      }

      const oldValue = number(product.stock) * number(product.cost);
      const newStock = number(product.stock) + packCount;
      product.cost = (oldValue + buyTotal) / newStock;
      product.stock = newStock;

      db.purchases.push({
        id: newId(),
        date: today(),
        productId: product.id,
        quantity: packCount,
        total: buyTotal,
        method: data.method
      });
    }

    changeBalance(data.method, -buyTotal);
    draftProductName = "";
    save();
    showPage("products");
  }

  if (form.id === "salesForm") {
    event.preventDefault();

    const quantity = number(data.quantity);
    const price = number(data.price);
    const total = quantity * price;
    let product = null;
    let name = "";
    let unit = "";
    let cogs = 0;
    let registered = data.status === "registered";

    if (registered) {
      product = db.products.find(p => p.id === data.productId);
      if (!product) {
        alert("Pilih barang yang terdaftar.");
        return;
      }
      if (quantity > number(product.stock)) {
        alert("Stok tidak mencukupi. Stok tersedia: " + product.stock + " " + product.unit);
        return;
      }

      name = product.name;
      unit = product.unit;
      cogs = quantity * number(product.cost);
      product.stock -= quantity;
    } else {
      name = data.unknownName.trim();
      unit = data.unknownUnit.trim();
      if (!name) {
        alert("Masukkan nama barang.");
        return;
      }
    }

    db.sales.push({
      id: newId(),
      date: data.date,
      productId: product?.id || null,
      name,
      unit,
      quantity,
      price,
      total,
      cogs,
      method: data.method,
      registered
    });

    changeBalance(data.method, total);
    save();
    showPage("sales");
  }

  if (form.id === "checkForm") {
    event.preventDefault();
    const existing = db.dailyChecks.find(x => x.date === data.date);
    const check = {
      date: data.date,
      cashActual: number(data.cashActual),
      bankActual: number(data.bankActual)
    };

    if (existing) Object.assign(existing, check);
    else db.dailyChecks.push(check);

    save();
    showPage("sales");
  }

  if (form.id === "expenseForm") {
    event.preventDefault();
    const amount = number(data.amount);
    db.expenses.push({
      id: newId(),
      date: data.date,
      note: data.note,
      type: data.type,
      amount,
      method: data.method
    });
    changeBalance(data.method, -amount);
    save();
    showPage("expenses");
  }
});

ensureMenu();
updateDashboard();
showPage("dashboard");
