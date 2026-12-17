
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
    "products",
    "sales",
    "purchases",
    "expenses",
    "capital",
    "dailyChecks",
    "profitShares"
  ].forEach(key => {
    if (!Array.isArray(db[key])) db[key] = [];
  });

  // Menjaga data lama agar tetap terbaca.
  db.cash = Number(db.cash || 0);
  db.bank = Number(db.bank || 0);

} catch {
  db = { ...emptyDB };
}

let currentPage = "dashboard";

const $ = id => document.getElementById(id);
const num = value => Number(value || 0);
const rupiah = value =>
  "Rp" + Math.round(num(value)).toLocaleString("id-ID");

const makeId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const today = () => {
  const d = new Date();

  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0")
  ].join("-");
};

const safe = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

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
        <div>
          <h3>${title}</h3>
          <p>${subtitle || ""}</p>
        </div>
      </div>
      ${content}
    </section>
  `;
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
    </div>
  `;
}

function field(label, name, type = "text", value = "", extra = "") {
  return `
    <div class="field">
      <label>${label}</label>
      <input
        type="${type}"
        name="${name}"
        value="${safe(value)}"
        ${extra}
      >
    </div>
  `;
}

function selectField(label, name, options) {
  return `
    <div class="field">
      <label>${label}</label>
      <select name="${name}">
        ${options}
      </select>
    </div>
  `;
}

function changeBalance(method, amount) {
  if (method === "cash") {
    db.cash = num(db.cash) + amount;
  } else {
    db.bank = num(db.bank) + amount;
  }
}

function totalOmzet() {
  return db.sales.reduce((sum, item) => {
    return sum + num(item.total);
  }, 0);
}

function totalPembelian() {
  return db.purchases.reduce((sum, item) => {
    return sum + num(item.total);
  }, 0);
}

function totalOperasional() {
  return db.expenses
    .filter(item => item.type === "Operasional")
    .reduce((sum, item) => sum + num(item.amount), 0);
}

function totalPrive() {
  return db.expenses
    .filter(item => item.type === "Prive")
    .reduce((sum, item) => sum + num(item.amount), 0);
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

// =====================================
// NAVIGASI DAN TOMBOL
// =====================================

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
    return;
  }

  if (event.target.closest("#settleSharing")) {
    settleSharing();
    return;
  }

  if (event.target.closest("#backupData")) {
    backupData();
    return;
  }

  if (event.target.closest("#resetData")) {
    resetData();
  }
});

// =====================================
// DASHBOARD
// =====================================

function dashboardPage() {
  setTitle(
    "Dashboard",
    "Ringkasan pemasukan dan pengeluaran warung."
  );

  const date = today();

  const sales = db.sales.filter(x => x.date === date);
  const purchases = db.purchases.filter(x => x.date === date);
  const expenses = db.expenses.filter(x => x.date === date);

  const omzet = sales.reduce((s, x) => s + num(x.total), 0);

  const purchaseTotal = purchases.reduce(
    (s, x) => s + num(x.total), 0
  );

  const operational = expenses
    .filter(x => x.type === "Operasional")
    .reduce((s, x) => s + num(x.amount), 0);

  const prive = expenses
    .filter(x => x.type === "Prive")
    .reduce((s, x) => s + num(x.amount), 0);

  const totalOutflow = purchaseTotal + operational + prive;

  const cash = num(db.cash);
  const bank = num(db.bank);

  $("content").innerHTML = `
    <div class="summary-grid dashboard-summary-grid">

      ${stat(
        "Omzet Hari Ini",
        rupiah(omzet),
        "↗",
        "green",
        "Penjualan hari ini"
      )}

      ${stat(
        "Total Omzet Keseluruhan",
        rupiah(totalOmzet()),
        "▤",
        "blue",
        "Seluruh riwayat penjualan"
      )}

      ${stat(
        "Pembelian Barang Hari Ini",
        rupiah(purchaseTotal),
        "＋",
        "orange",
        "Belanja barang dagangan"
      )}

      ${stat(
        "Pengeluaran Operasional",
        rupiah(operational),
        "↘",
        "red",
        "Biaya operasional hari ini"
      )}

      ${stat(
        "Pengambilan Pribadi",
        rupiah(prive),
        "−",
        "orange",
        "Prive hari ini"
      )}

      ${stat(
        "TOTAL UANG KELUAR",
        rupiah(totalOutflow),
        "↘",
        "red",
        "Pembelian + seluruh pengeluaran"
      )}

    </div>

    ${panel(
      "TOTAL UANG YANG TERSEDIA",
      "Gabungan uang tunai dan QRIS.",
      `
        <div class="money-summary-grid">

          <div class="money-total">
            ${stat(
              "TOTAL KESELURUHAN",
              rupiah(cash + bank),
              "",
              "green",
              "Total Cash + QRIS"
            )}
          </div>

          <div class="money-subcards">
            ${stat(
              "Cash",
              rupiah(cash),
              "",
              "orange",
              "Uang tunai"
            )}

            ${stat(
              "QRIS",
              rupiah(bank),
              "",
              "blue",
              "Saldo QRIS"
            )}
          </div>

        </div>
      `
    )}

    ${panel(
      "Menu Cepat",
      "Akses pencatatan utama.",
      `
        <div class="quick-grid dashboard-quick-grid">

          <button class="quick-button" data-page="sales">
            <span>▣</span>
            <strong>Penjualan</strong>
          </button>

          <button class="quick-button" data-page="purchases">
            <span>＋</span>
            <strong>Pembelian Barang</strong>
          </button>

          <button class="quick-button" data-page="expenses">
            <span>↘</span>
            <strong>Pengeluaran</strong>
          </button>

          <button class="quick-button" data-page="reports">
            <span>▤</span>
            <strong>Laporan</strong>
          </button>

        </div>
      `
    )}

    <div class="content-grid">

      ${panel(
        "Aktivitas Hari Ini",
        "Ringkasan transaksi hari ini.",
        `
          <div class="info-row">
            <span>Jumlah catatan penjualan</span>
            <strong>${sales.length}</strong>
          </div>

          <div class="info-row">
            <span>Omzet hari ini</span>
            <strong class="positive">${rupiah(omzet)}</strong>
          </div>

          <div class="info-row">
            <span>Pembelian barang</span>
            <strong>${rupiah(purchaseTotal)}</strong>
          </div>

          <div class="info-row">
            <span>Pengeluaran operasional</span>
            <strong>${rupiah(operational)}</strong>
          </div>

          <div class="info-row">
            <span>Pengambilan pribadi</span>
            <strong>${rupiah(prive)}</strong>
          </div>

          <div class="info-row">
            <span>Total uang keluar</span>
            <strong>${rupiah(totalOutflow)}</strong>
          </div>
        `
      )}

      ${panel(
        "Riwayat Pembukuan",
        "Jumlah seluruh catatan.",
        `
          <div class="info-row">
            <span>Transaksi penjualan</span>
            <strong>${db.sales.length}</strong>
          </div>

          <div class="info-row">
            <span>Transaksi pembelian</span>
            <strong>${db.purchases.length}</strong>
          </div>

          <div class="info-row">
            <span>Transaksi pengeluaran</span>
            <strong>${db.expenses.length}</strong>
          </div>
        `
      )}

    </div>
  `;
}

// =====================================
// PENJUALAN
// =====================================

function createSaleRow() {
  return `
    <div class="sale-line panel">

      <div class="form-grid">

        ${field(
          "Nama barang",
          "name",
          "text",
          "",
          "required placeholder='Nama barang'"
        )}

        ${field(
          "Jumlah",
          "quantity",
          "number",
          "1",
          "min='0.01' step='any' required"
        )}

        ${field(
          "Satuan",
          "unit",
          "text",
          "pcs",
          "required placeholder='pcs, liter, sachet'"
        )}

        ${field(
          "Harga jual per satuan",
          "price",
          "number",
          "",
          "min='0' required"
        )}

        ${selectField(
          "Pembayaran",
          "method",
          `
            <option value="cash">Cash</option>
            <option value="bank">QRIS</option>
          `
        )}

      </div>

      <button
        type="button"
        class="btn secondary"
        data-remove-sale
      >
        Hapus baris
      </button>

    </div>
  `;
}

function addSaleRow() {
  const container = $("saleLines");
  if (!container) return;

  container.insertAdjacentHTML("beforeend", createSaleRow());
}

function salesPage() {
  setTitle(
    "Penjualan",
    "Catat barang yang dibeli pelanggan."
  );

  const date = today();

  $("content").innerHTML = `

    ${panel(
      "Catat Penjualan",
      "Masukkan barang yang dibeli pelanggan.",
      `
        <form id="salesForm" class="form-card">

          ${field(
            "Tanggal penjualan",
            "date",
            "date",
            date,
            "required"
          )}

          <div id="saleLines">
            ${createSaleRow()}
          </div>

          <div class="btn-row">

            <button
              type="button"
              class="btn secondary"
              id="addSaleRow"
            >
              + Tambah Barang
            </button>

            <button class="btn">
              Simpan Penjualan
            </button>

          </div>

        </form>
      `
    )}

    ${panel(
      "Riwayat Penjualan",
      "Semua transaksi penjualan.",
      `
        <div class="field" style="max-width:220px">
          <label>Lihat tanggal</label>
          <input
            type="date"
            id="salesDate"
            value="${date}"
          >
        </div>

        <div id="salesTable">
          ${dailySalesTable(date)}
        </div>
      `
    )}

    ${panel(
      "Pencocokan Uang Aktual",
      "Bandingkan catatan dengan uang yang benar-benar diterima.",
      `
        <form id="checkForm" class="form-card">

          <div class="form-grid">

            ${field(
              "Tanggal",
              "date",
              "date",
              date,
              "required"
            )}

            ${field(
              "Cash aktual dari penjualan",
              "cashActual",
              "number",
              "",
              "min='0' required"
            )}

            ${field(
              "QRIS aktual dari penjualan",
              "bankActual",
              "number",
              "",
              "min='0' required"
            )}

          </div>

          <div class="btn-row">
            <button class="btn">
              Simpan Pencocokan
            </button>
          </div>

        </form>

        <div id="checkResult">
          ${checkResult(date)}
        </div>
      `
    )}

  `;

  $("salesDate").addEventListener("change", event => {
    $("salesTable").innerHTML =
      dailySalesTable(event.target.value);
  });
}

function dailySalesTable(date) {
  const rows = db.sales.filter(x => x.date === date);

  if (!rows.length) {
    return `<div class="empty">Belum ada penjualan pada tanggal ini.</div>`;
  }

  const cash = rows
    .filter(x => x.method === "cash")
    .reduce((s, x) => s + num(x.total), 0);

  const bank = rows
    .filter(x => x.method === "bank")
    .reduce((s, x) => s + num(x.total), 0);

  return `
    <div class="table-wrap">

      <table>

        <thead>
          <tr>
            <th>Barang</th>
            <th>Jumlah</th>
            <th>Pembayaran</th>
            <th>Total</th>
          </tr>
        </thead>

        <tbody>

          ${rows.map(x => `
            <tr>
              <td>${safe(x.name || "Barang")}</td>
              <td>
                ${num(x.quantity)}
                ${safe(x.unit || "")}
              </td>
              <td>
                ${x.method === "cash" ? "Cash" : "QRIS"}
              </td>
              <td>
                <strong>${rupiah(x.total)}</strong>
              </td>
            </tr>
          `).join("")}

        </tbody>

      </table>

    </div>

    <div class="info-row">
      <span>Penerimaan Cash</span>
      <strong>${rupiah(cash)}</strong>
    </div>

    <div class="info-row">
      <span>Penerimaan QRIS</span>
      <strong>${rupiah(bank)}</strong>
    </div>

    <div class="info-row">
      <span>Total Omzet</span>
      <strong class="positive">${rupiah(cash + bank)}</strong>
    </div>
  `;
}

function checkResult(date) {
  const check = db.dailyChecks.find(x => x.date === date);

  if (!check) {
    return `<div class="empty">Belum ada pencocokan uang pada tanggal ini.</div>`;
  }

  const rows = db.sales.filter(x => x.date === date);

  const cash = rows
    .filter(x => x.method === "cash")
    .reduce((s, x) => s + num(x.total), 0);

  const bank = rows
    .filter(x => x.method === "bank")
    .reduce((s, x) => s + num(x.total), 0);

  return `
    <div class="info-row">
      <span>Selisih Cash</span>
      <strong>${rupiah(num(check.cashActual) - cash)}</strong>
    </div>

    <div class="info-row">
      <span>Selisih QRIS</span>
      <strong>${rupiah(num(check.bankActual) - bank)}</strong>
    </div>
  `;
}

// =====================================
// PEMBELIAN BARANG
// =====================================

function purchasesPage() {
  setTitle(
    "Pembelian Barang",
    "Catat uang yang digunakan untuk belanja barang."
  );

  const rows = db.purchases.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date)}</td>
      <td>${safe(x.description || x.name || "Pembelian lama")}</td>
      <td>${rupiah(x.total)}</td>
      <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `

    ${panel(
      "Catat Pembelian",
      "Tidak perlu memasukkan stok atau jumlah barang.",
      `
        <form id="purchaseForm" class="form-card">

          <div class="form-grid">

            ${field(
              "Tanggal",
              "date",
              "date",
              today(),
              "required"
            )}

            ${field(
              "Keterangan belanja",
              "description",
              "text",
              "",
              "required placeholder='Contoh: Belanja grosir'"
            )}

            ${field(
              "Total pembayaran",
              "total",
              "number",
              "",
              "min='1' required"
            )}

            ${selectField(
              "Pembayaran dari",
              "method",
              `
                <option value="cash">Cash</option>
                <option value="bank">QRIS</option>
              `
            )}

          </div>

          <div class="btn-row">
            <button class="btn">
              Simpan Pembelian
            </button>
          </div>

        </form>
      `
    )}

    ${panel(
      "Riwayat Pembelian",
      "Seluruh catatan belanja barang.",
      rows ? `
        <div class="table-wrap">
          <table>

            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Total</th>
                <th>Metode</th>
              </tr>
            </thead>

            <tbody>${rows}</tbody>

          </table>
        </div>
      ` : `
        <div class="empty">Belum ada pembelian.</div>
      `
    )}

  `;
}

// =====================================
// PENGELUARAN
// =====================================

function expensesPage() {
  setTitle(
    "Pengeluaran",
    "Catat biaya operasional dan pengambilan pribadi."
  );

  const rows = db.expenses.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date)}</td>
      <td>${safe(x.category || "-")}</td>
      <td>${safe(x.note || "-")}</td>
      <td>${safe(x.type)}</td>
      <td>${rupiah(x.amount)}</td>
      <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `

    ${panel(
      "Catat Pengeluaran",
      "Pisahkan biaya toko dengan pengambilan pribadi.",
      `
        <form id="expenseForm" class="form-card">

          <div class="form-grid">

            ${field(
              "Tanggal",
              "date",
              "date",
              today(),
              "required"
            )}

            ${selectField(
              "Kategori",
              "category",
              `
                <option value="Token Listrik">Token Listrik</option>
                <option value="Keperluan Toko">Keperluan Toko</option>
                <option value="Transportasi">Transportasi</option>
                <option value="Lainnya">Lainnya</option>
              `
            )}

            ${field(
              "Keterangan",
              "note",
              "text",
              "",
              "placeholder='Keterangan tambahan'"
            )}

            ${selectField(
              "Jenis",
              "type",
              `
                <option value="Operasional">Operasional toko</option>
                <option value="Prive">Pengambilan pribadi</option>
              `
            )}

            ${field(
              "Jumlah",
              "amount",
              "number",
              "",
              "min='1' required"
            )}

            ${selectField(
              "Dibayar dari",
              "method",
              `
                <option value="cash">Cash</option>
                <option value="bank">QRIS</option>
              `
            )}

          </div>

          <div class="btn-row">
            <button class="btn">
              Simpan Pengeluaran
            </button>
          </div>

        </form>
      `
    )}

    ${panel(
      "Riwayat Pengeluaran",
      "Semua pengeluaran yang pernah dicatat.",
      rows ? `
        <div class="table-wrap">
          <table>

            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Kategori</th>
                <th>Keterangan</th>
                <th>Jenis</th>
                <th>Jumlah</th>
                <th>Metode</th>
              </tr>
            </thead>

            <tbody>${rows}</tbody>

          </table>
        </div>
      ` : `
        <div class="empty">Belum ada pengeluaran.</div>
      `
    )}

  `;
}

// =====================================
// MODAL DAN SALDO
// =====================================

function capitalPage() {
  setTitle(
    "Modal & Saldo",
    "Catat uang tambahan yang dimasukkan ke warung."
  );

  const rows = db.capital.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date)}</td>
      <td>${safe(x.note || "Modal")}</td>
      <td>${rupiah(x.amount)}</td>
      <td>${x.method === "cash" ? "Cash" : "QRIS"}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `

    ${panel(
      "Saldo Saat Ini",
      "Posisi uang yang tercatat.",
      `
        <div class="summary-grid">

          ${stat(
            "TOTAL KESELURUHAN",
            rupiah(num(db.cash) + num(db.bank)),
            "",
            "green",
            "Cash + QRIS"
          )}

          ${stat(
            "Cash",
            rupiah(db.cash),
            "",
            "orange",
            "Uang tunai"
          )}

          ${stat(
            "QRIS",
            rupiah(db.bank),
            "",
            "blue",
            "Saldo digital"
          )}

        </div>
      `
    )}

    ${panel(
      "Tambah Modal",
      "Catat uang tambahan yang masuk.",
      `
        <form id="capitalForm" class="form-card">

          <div class="form-grid">

            ${field(
              "Tanggal",
              "date",
              "date",
              today(),
              "required"
            )}

            ${field(
              "Keterangan",
              "note",
              "text",
              "",
              "placeholder='Modal tambahan'"
            )}

            ${field(
              "Jumlah modal",
              "amount",
              "number",
              "",
              "min='1' required"
            )}

            ${selectField(
              "Masuk ke",
              "method",
              `
                <option value="cash">Cash</option>
                <option value="bank">QRIS</option>
              `
            )}

          </div>

          <div class="btn-row">
            <button class="btn">Simpan Modal</button>
          </div>

        </form>
      `
    )}

    ${panel(
      "Riwayat Modal",
      "Daftar modal yang pernah dimasukkan.",
      rows ? `
        <div class="table-wrap">
          <table>

            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Keterangan</th>
                <th>Jumlah</th>
                <th>Metode</th>
              </tr>
            </thead>

            <tbody>${rows}</tbody>

          </table>
        </div>
      ` : `
        <div class="empty">Belum ada catatan modal.</div>
      `
    )}

  `;
}

// =====================================
// LAPORAN
// =====================================

function reportsPage() {
  setTitle(
    "Laporan",
    "Ringkasan seluruh pemasukan dan pengeluaran."
  );

  const omzet = totalOmzet();
  const pembelian = totalPembelian();
  const operasional = totalOperasional();
  const prive = totalPrive();

  const semuaPengeluaran = db.expenses.reduce(
    (s, x) => s + num(x.amount), 0
  );

  const totalOutflow = pembelian + semuaPengeluaran;

  $("content").innerHTML = `

    ${panel(
      "Ringkasan Keuangan",
      "Akumulasi transaksi sejak pembukuan dimulai.",
      `
        <div class="summary-grid">

          ${stat(
            "Total Omzet",
            rupiah(omzet),
            "↗",
            "green",
            "Seluruh penjualan"
          )}

          ${stat(
            "Total Pembelian",
            rupiah(pembelian),
            "＋",
            "orange",
            "Belanja barang"
          )}

          ${stat(
            "Pengeluaran Operasional",
            rupiah(operasional),
            "↘",
            "red",
            "Biaya toko"
          )}

          ${stat(
            "Pengambilan Pribadi",
            rupiah(prive),
            "−",
            "blue",
            "Prive"
          )}

        </div>

        <h3>Rincian Uang Keluar</h3>

        <div class="info-row">
          <span>Pembelian barang</span>
          <strong>${rupiah(pembelian)}</strong>
        </div>

        <div class="info-row">
          <span>Pengeluaran operasional</span>
          <strong>${rupiah(operasional)}</strong>
        </div>

        <div class="info-row">
          <span>Pengambilan pribadi</span>
          <strong>${rupiah(prive)}</strong>
        </div>

        <div class="info-row">
          <span>Total uang keluar</span>
          <strong>${rupiah(totalOutflow)}</strong>
        </div>

        <h3>Posisi Uang</h3>

        <div class="info-row">
          <span>Uang Cash</span>
          <strong>${rupiah(db.cash)}</strong>
        </div>

        <div class="info-row">
          <span>Saldo QRIS</span>
          <strong>${rupiah(db.bank)}</strong>
        </div>

        <div class="info-row">
          <span>Total uang tersedia</span>
          <strong>${rupiah(num(db.cash) + num(db.bank))}</strong>
        </div>

        <h3>Selisih Arus Kas</h3>

        <div class="info-row">
          <span>Omzet dikurangi seluruh uang keluar</span>
          <strong>${rupiah(omzet - totalOutflow)}</strong>
        </div>

        <p class="hint">
          Angka tersebut merupakan selisih omzet dan uang keluar,
          bukan keuntungan bersih. Keuntungan yang akurat memerlukan
          perhitungan modal barang yang benar-benar terjual.
        </p>
      `
    )}

  `;
}

// =====================================
// BARANG LAMA
// =====================================

function productsPage() {
  setTitle(
    "Barang",
    "Pencatatan baru tidak lagi menggunakan sistem stok."
  );

  $("content").innerHTML = panel(
    "Sistem Tanpa Stok",
    "Pencatatan barang dilakukan langsung melalui menu penjualan.",
    `
      <p>
        Kamu tidak perlu mendaftarkan barang atau memasukkan jumlah
        persediaan terlebih dahulu.
      </p>

      <p>
        Cukup masukkan nama barang, jumlah, satuan, dan harga jual
        ketika terjadi penjualan.
      </p>

      <p class="hint">
        Data produk lama tetap disimpan dan tidak dihapus.
      </p>

      <button class="btn" data-page="sales">
        Mulai Catat Penjualan
      </button>
    `
  );
}

function pendingPage() {
  setTitle(
    "Barang Lama",
    "Riwayat barang lama yang belum terdaftar."
  );

  $("content").innerHTML = panel(
    "Informasi",
    "Menu stok tidak lagi digunakan.",
    `
      <p>
        Untuk pencatatan baru, langsung masukkan nama barang
        pada menu Penjualan.
      </p>

      <button class="btn" data-page="sales">
        Buka Penjualan
      </button>
    `
  );
}

// =====================================
// PEMBAGIAN HASIL MANUAL
// =====================================

function sharingPage() {
  setTitle(
    "Pembagian Hasil",
    "Catat pembagian uang hasil usaha secara manual."
  );

  const rows = db.profitShares.slice().reverse().map(x => `
    <tr>
      <td>${dateText(x.date || x.end)}</td>
      <td>${rupiah(x.net)}</td>
      <td>${rupiah(x.myShare)}</td>
      <td>${rupiah(x.grandmaShare)}</td>
    </tr>
  `).join("");

  $("content").innerHTML = `

    ${panel(
      "Catat Pembagian Hasil",
      "Masukkan jumlah keuntungan yang sudah dihitung secara terpisah.",
      `
        <form id="sharingForm" class="form-card">

          <div class="form-grid">

            ${field(
              "Tanggal",
              "date",
              "date",
              today(),
              "required"
            )}

            ${field(
              "Jumlah hasil yang dibagikan",
              "net",
              "number",
              "",
              "min='1' required"
            )}

          </div>

          <p class="hint">
            Sistem membagi jumlah yang dimasukkan menjadi dua bagian
            sama besar. Pastikan jumlah tersebut memang keuntungan
            yang sudah dihitung, bukan sekadar sisa uang kas.
          </p>

          <div class="btn-row">
            <button class="btn">
              Simpan Pembagian
            </button>
          </div>

        </form>
      `
    )}

    ${panel(
      "Riwayat Pembagian",
      "Catatan pembagian hasil sebelumnya.",
      rows ? `
        <div class="table-wrap">
          <table>

            <thead>
              <tr>
                <th>Tanggal</th>
                <th>Total</th>
                <th>Bagian 1</th>
                <th>Bagian 2</th>
              </tr>
            </thead>

            <tbody>${rows}</tbody>

          </table>
        </div>
      ` : `
        <div class="empty">Belum ada pembagian yang dicatat.</div>
      `
    )}

  `;
}

function settleSharing() {
  const form = $("sharingForm");

  if (!form) return;

  const data = Object.fromEntries(
    new FormData(form).entries()
  );

  const amount = num(data.net);

  if (amount <= 0) {
    alert("Masukkan jumlah pembagian yang benar.");
    return;
  }

  db.profitShares.push({
    id: makeId(),
    date: data.date,
    net: amount,
    myShare: amount / 2,
    grandmaShare: amount / 2
  });

  save();
  sharingPage();

  alert("Pembagian hasil berhasil dicatat.");
}

// =====================================
// MENU LAINNYA
// =====================================

function morePage() {
  setTitle(
    "Lainnya",
    "Menu tambahan pembukuan toko."
  );

  $("content").innerHTML = `

    ${panel(
      "Menu Tambahan",
      "Fitur pembukuan.",
      `
        <div class="quick-grid">

          <button class="quick-button" data-page="purchases">
            <span>＋</span>
            <strong>Pembelian Barang</strong>
          </button>

          <button class="quick-button" data-page="capital">
            <span>＋</span>
            <strong>Modal & Saldo</strong>
          </button>

          <button class="quick-button" data-page="expenses">
            <span>↘</span>
            <strong>Pengeluaran</strong>
          </button>

          <button class="quick-button" data-page="sharing">
            <span>◈</span>
            <strong>Pembagian Hasil</strong>
          </button>

        </div>
      `
    )}

    ${panel(
      "Pengaturan Data",
      "Cadangkan atau reset pembukuan.",
      `
        <div class="form-actions">

          <button
            type="button"
            class="btn btn-secondary"
            id="backupData"
          >
            Unduh Backup Data
          </button>

          <button
            type="button"
            class="btn btn-danger"
            id="resetData"
          >
            Reset Semua Data
          </button>

        </div>

        <p class="muted">
          Selalu unduh backup sebelum melakukan reset.
        </p>
      `
    )}

  `;
}

// =====================================
// FORM SUBMIT
// =====================================

$("content").addEventListener("submit", event => {
  const form = event.target;

  if (!form.matches("form")) return;

  event.preventDefault();

  const data = Object.fromEntries(
    new FormData(form).entries()
  );

  // PENJUALAN
  if (form.id === "salesForm") {
    const date = data.date;
    const lines = [...form.querySelectorAll(".sale-line")];

    if (!lines.length) {
      return alert("Masukkan barang yang terjual.");
    }

    const newSales = [];

    for (const line of lines) {
      const name = line.querySelector('[name="name"]').value.trim();
      const quantity = num(
        line.querySelector('[name="quantity"]').value
      );
      const unit = line.querySelector('[name="unit"]').value.trim();
      const price = num(
        line.querySelector('[name="price"]').value
      );
      const method = line.querySelector('[name="method"]').value;

      if (!name || !unit || quantity <= 0 || price < 0) {
        return alert("Periksa nama barang, jumlah, satuan, dan harga.");
      }

      newSales.push({
        id: makeId(),
        date,
        name,
        quantity,
        unit,
        price,
        total: quantity * price,
        method,
        registered: true
      });
    }

    newSales.forEach(sale => {
      db.sales.push(sale);

      // Penjualan tanggal lampau tidak mengubah saldo sekarang.
      if (sale.date === today()) {
        changeBalance(sale.method, sale.total);
      }
    });

    save();
    navigate("sales");

    alert("Penjualan berhasil disimpan.");
    return;
  }

  // PEMBELIAN BARANG
  if (form.id === "purchaseForm") {
    const amount = num(data.total);

    if (!data.description.trim() || amount <= 0) {
      return alert("Lengkapi keterangan dan jumlah pembelian.");
    }

    db.purchases.push({
      id: makeId(),
      date: data.date,
      description: data.description.trim(),
      total: amount,
      method: data.method
    });

    if (data.date === today()) {
      changeBalance(data.method, -amount);
    }

    save();
    navigate("purchases");

    alert("Pembelian berhasil disimpan.");
    return;
  }

  // PENGELUARAN
  if (form.id === "expenseForm") {
    const amount = num(data.amount);

    if (amount <= 0) {
      return alert("Masukkan jumlah pengeluaran.");
    }

    db.expenses.push({
      id: makeId(),
      date: data.date,
      category: data.category,
      note: data.note,
      type: data.type,
      amount,
      method: data.method
    });

    if (data.date === today()) {
      changeBalance(data.method, -amount);
    }

    save();
    navigate("expenses");

    alert("Pengeluaran berhasil disimpan.");
    return;
  }

  // MODAL
  if (form.id === "capitalForm") {
    const amount = num(data.amount);

    if (amount <= 0) {
      return alert("Masukkan jumlah modal yang benar.");
    }

    db.capital.push({
      id: makeId(),
      date: data.date,
      note: data.note,
      amount,
      method: data.method
    });

    if (data.date === today()) {
      changeBalance(data.method, amount);
    }

    save();
    navigate("capital");

    alert("Modal berhasil disimpan.");
    return;
  }

  // PENCOCOKAN UANG
  if (form.id === "checkForm") {
    const check = {
      date: data.date,
      cashActual: num(data.cashActual),
      bankActual: num(data.bankActual)
    };

    const old = db.dailyChecks.find(
      x => x.date === data.date
    );

    if (old) {
      Object.assign(old, check);
    } else {
      db.dailyChecks.push(check);
    }

    save();
    navigate("sales");

    alert("Pencocokan uang berhasil disimpan.");
    return;
  }

  // PEMBAGIAN HASIL MANUAL
  if (form.id === "sharingForm") {
    const amount = num(data.net);

    if (amount <= 0) {
      return alert("Masukkan jumlah pembagian yang benar.");
    }

    db.profitShares.push({
      id: makeId(),
      date: data.date,
      net: amount,
      myShare: amount / 2,
      grandmaShare: amount / 2
    });

    save();
    navigate("sharing");

    alert("Pembagian hasil berhasil dicatat.");
  }
});

// =====================================
// BACKUP DATA
// =====================================

function backupData() {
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

// =====================================
// RESET DATA
// =====================================

function resetData() {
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

// =====================================
// MULAI APLIKASI
// =====================================

updateHeader();
navigate("dashboard");
