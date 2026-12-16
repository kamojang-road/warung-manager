
const KEY = "warungManagerData";

let db = JSON.parse(localStorage.getItem(KEY)) || {
  products: [],
  sales: [],
  purchases: [],
  expenses: [],
  cash: 0,
  bank: 0
};

const rupiah = n => "Rp" + Number(n || 0).toLocaleString("id-ID");
const today = () => new Date().toISOString().slice(0, 10);

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  updateDashboard();
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function updateDashboard() {
  const sales = db.sales
    .filter(x => x.date === today())
    .reduce((s, x) => s + x.total, 0);

  const expenses = db.expenses
    .filter(x => x.date === today() && x.type === "Operasional")
    .reduce((s, x) => s + x.amount, 0);

  document.getElementById("todaySales").textContent = rupiah(sales);
  document.getElementById("todayExpenses").textContent = rupiah(expenses);
  document.getElementById("productCount").textContent = db.products.length;
}

function productOptions() {
  return db.products.map(p =>
    `<option value="${p.id}">${escapeHTML(p.name)}</option>`
  ).join("");
}

function showPage(page) {
  const content = document.getElementById("content");

  if (page === "products") {
    content.innerHTML = `
      <h2>Data Produk</h2>
      <form id="productForm">
        <p>Nama produk</p>
        <input name="name" required placeholder="Contoh: Beras">
        <p>Satuan</p>
        <input name="unit" required placeholder="Contoh: kg, liter, pcs">
        <p>Stok awal</p>
        <input name="stock" type="number" min="0" step="any" required>
        <p>Harga modal per satuan</p>
        <input name="cost" type="number" min="0" required>
        <p>Harga jual per satuan</p>
        <input name="price" type="number" min="0" required>
        <button type="submit">Simpan Produk</button>
      </form>
      <hr>
      <h3>Daftar Produk</h3>
      ${db.products.map(p => `
        <p><b>${escapeHTML(p.name)}</b> —
        Stok: ${p.stock} ${escapeHTML(p.unit)} —
        Jual: ${rupiah(p.price)}</p>
      `).join("") || "<p>Belum ada produk.</p>"}
    `;
  }

  if (page === "sales") {
    content.innerHTML = `
      <h2>Rekap Penjualan Harian</h2>
      <p>Masukkan total penjualan per produk, bukan per pelanggan.</p>
      <form id="salesForm">
        <p>Tanggal</p>
        <input name="date" type="date" value="${today()}" required>
        <p>Produk</p>
        <select name="product" required>${productOptions()}</select>
        <p>Jumlah terjual</p>
        <input name="qty" type="number" min="0.01" step="any" required>
        <p>Harga jual per satuan</p>
        <input name="price" type="number" min="0" required>
        <p>Metode pembayaran</p>
        <select name="method">
          <option value="cash">Tunai</option>
          <option value="bank">Transfer / QRIS</option>
        </select>
        <button type="submit">Simpan Penjualan</button>
      </form>
      <hr>
      <h3>Riwayat Penjualan</h3>
      ${db.sales.slice().reverse().map(x => `
        <p>${x.date} — ${escapeHTML(x.name)}:
        ${x.qty} ${escapeHTML(x.unit)} — ${rupiah(x.total)}
        (${x.method === "cash" ? "Tunai" : "Transfer/QRIS"})</p>
      `).join("") || "<p>Belum ada penjualan.</p>"}
    `;
  }

  if (page === "purchases") {
    content.innerHTML = `
      <h2>Pembelian Stok</h2>
      <form id="purchaseForm">
        <p>Tanggal</p>
        <input name="date" type="date" value="${today()}" required>
        <p>Produk</p>
        <select name="product" required>${productOptions()}</select>
        <p>Jumlah dibeli</p>
        <input name="qty" type="number" min="0.01" step="any" required>
        <p>Harga beli per satuan</p>
        <input name="cost" type="number" min="0" required>
        <p>Dibayar menggunakan</p>
        <select name="method">
          <option value="cash">Tunai</option>
          <option value="bank">Transfer / QRIS</option>
        </select>
        <button type="submit">Simpan Pembelian</button>
      </form>
      <hr>
      <h3>Riwayat Pembelian</h3>
      ${db.purchases.slice().reverse().map(x => `
        <p>${x.date} — ${escapeHTML(x.name)}:
        ${x.qty} ${escapeHTML(x.unit)} — ${rupiah(x.total)}</p>
      `).join("") || "<p>Belum ada pembelian.</p>"}
    `;
  }

  if (page === "expenses") {
    content.innerHTML = `
      <h2>Pengeluaran</h2>
      <form id="expenseForm">
        <p>Tanggal</p>
        <input name="date" type="date" value="${today()}" required>
        <p>Keterangan</p>
        <input name="note" required placeholder="Contoh: Listrik">
        <p>Jumlah</p>
        <input name="amount" type="number" min="1" required>
        <p>Jenis pengeluaran</p>
        <select name="type">
          <option>Operasional</option>
          <option>Prive (uang pribadi)</option>
        </select>
        <p>Sumber pembayaran</p>
        <select name="method">
          <option value="cash">Tunai</option>
          <option value="bank">Transfer / QRIS</option>
        </select>
        <button type="submit">Simpan Pengeluaran</button>
      </form>
      <hr>
      <h3>Riwayat Pengeluaran</h3>
      ${db.expenses.slice().reverse().map(x => `
        <p>${x.date} — ${escapeHTML(x.note)}:
        ${rupiah(x.amount)} (${escapeHTML(x.type)})</p>
      `).join("") || "<p>Belum ada pengeluaran.</p>"}
    `;
  }

  if (page === "reports") {
    const revenue = db.sales.reduce((s, x) => s + x.total, 0);
    const cogs = db.sales.reduce((s, x) => s + x.cogs, 0);
    const operating = db.expenses
      .filter(x => x.type === "Operasional")
      .reduce((s, x) => s + x.amount, 0);
    const profit = revenue - cogs - operating;
    const prive = db.expenses
      .filter(x => x.type === "Prive (uang pribadi)")
      .reduce((s, x) => s + x.amount, 0);

    content.innerHTML = `
      <h2>Laporan Warung</h2>
      <p>Total penjualan: <b>${rupiah(revenue)}</b></p>
      <p>Harga pokok barang terjual: ${rupiah(cogs)}</p>
      <p>Laba kotor: ${rupiah(revenue - cogs)}</p>
      <p>Pengeluaran operasional: ${rupiah(operating)}</p>
      <hr>
      <h3>Laba bersih: ${rupiah(profit)}</h3>
      <p>Prive (uang pribadi): ${rupiah(prive)}</p>
      <hr>
      <h3>Saldo tercatat</h3>
      <p>Kas tunai: ${rupiah(db.cash)}</p>
      <p>Bank / QRIS: ${rupiah(db.bank)}</p>
      <h3>Nilai persediaan</h3>
      <p>${rupiah(db.products.reduce((s,p) => s + p.stock * p.cost, 0))}</p>
      <p><small>Laporan ini menghitung seluruh transaksi yang tersimpan sejak pembukuan dimulai.</small></p>
    `;
  }

  updateDashboard();
}

document.getElementById("content").addEventListener("submit", function(e) {
  e.preventDefault();
  const form = e.target;
  const f = Object.fromEntries(new FormData(form).entries());

  if (form.id === "productForm") {
    db.products.push({
      id: Date.now(),
      name: f.name.trim(),
      unit: f.unit.trim(),
      stock: Number(f.stock),
      cost: Number(f.cost),
      price: Number(f.price)
    });
    save();
    showPage("products");
    alert("Produk berhasil disimpan.");
  }

  if (form.id === "salesForm") {
    const p = db.products.find(x => x.id === Number(f.product));
    const qty = Number(f.qty);
    const price = Number(f.price);

    if (!p) return alert("Produk tidak ditemukan.");
    if (qty > p.stock) return alert("Stok tidak mencukupi.");

    const total = qty * price;
    const cogs = qty * p.cost;

    p.stock -= qty;
    if (f.method === "cash") db.cash += total;
    else db.bank += total;

    db.sales.push({
      date: f.date, name: p.name, unit: p.unit,
      qty, total, cogs, method: f.method
    });

    save();
    showPage("sales");
    alert("Penjualan berhasil disimpan.");
  }

  if (form.id === "purchaseForm") {
    const p = db.products.find(x => x.id === Number(f.product));
    const qty = Number(f.qty);
    const cost = Number(f.cost);

    if (!p) return alert("Produk tidak ditemukan.");

    const total = qty * cost;
    const oldValue = p.stock * p.cost;
    p.stock += qty;
    p.cost = (oldValue + total) / p.stock;

    if (f.method === "cash") db.cash -= total;
    else db.bank -= total;

    db.purchases.push({
      date: f.date, name: p.name, unit: p.unit,
      qty, total, method: f.method
    });

    save();
    showPage("purchases");
    alert("Pembelian stok berhasil disimpan.");
  }

  if (form.id === "expenseForm") {
    const amount = Number(f.amount);

    if (f.method === "cash") db.cash -= amount;
    else db.bank -= amount;

    db.expenses.push({
      date: f.date, note: f.note.trim(),
      amount, type: f.type, method: f.method
    });

    save();
    showPage("expenses");
    alert("Pengeluaran berhasil disimpan.");
  }
});

updateDashboard();
