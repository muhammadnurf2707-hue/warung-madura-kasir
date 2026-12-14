// ===== PENGENDALI APLIKASI =====
const app = document.getElementById('app');
const modal = document.getElementById('modal');

function pesan(teks) {
  const t = document.getElementById('toast');
  t.textContent = teks;
  clearTimeout(pesan.timer);
  pesan.timer = setTimeout(() => t.textContent = '', 4000);
}

function render() {
  if (ui.hal === 'awal') {
    app.innerHTML = `<div class="awal"><img src="${logoSrc()}" alt="Logo"><h1>${esc(db.toko.nama)} POS</h1><p>"Belanja Lengkap, Harga Bersahabat"</p><div class="jam" id="jam"></div><button data-a="masuk">Masuk Aplikasi →</button></div>`;
    return jam();
  }
  const fokus = document.activeElement?.id;
  const gulir = window.scrollY;
  ui.keranjang = ui.keranjang.filter(k => cariProduk(k.id));
  app.innerHTML = `<nav class="sidebar"><div class="merek"><img src="${logoSrc()}" alt="">${esc(db.toko.nama)}</div>
    ${MENU.map(([k, l]) => `<button class="${ui.hal === k ? 'aktif' : ''}" data-a="menu" data-id="${k}">${l}</button>`).join('')}<p id="jam"></p></nav>
    <main class="konten"><div class="topbar"><button data-a="buka">☰</button>${esc(db.toko.nama)} POS</div>${HALAMAN[ui.hal]()}</main>`;
  jam();
  const el = fokus && document.getElementById(fokus);
  if (el) {
    el.focus();
    // kursor kembali ke akhir teks pencarian
    if (el.type === 'search') el.setSelectionRange(el.value.length, el.value.length);
  }
  window.scrollTo(0, gulir);
}

function jam() {
  const el = document.getElementById('jam');
  if (el) el.textContent = new Date().toLocaleString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

// ----- Dialog tambah / edit barang -----
function formProduk(p) {
  ui.edit = p?.id || null;
  const v = p || { sku: 'WM' + Date.now().toString().slice(-6), nama: '', merek: '', kategori: KATEGORI[0], satuan: 'pcs', beli: '', jual: '', stok: 0, min: 5, masuk: tglLokal() };
  modal.innerHTML = `<div class="dialog"><h2>${p ? 'Edit' : 'Tambah'} barang</h2><form class="form" data-f="produk">
    ${input('Kode / SKU', 'sku', 'text', v.sku)}${input('Nama produk', 'nama', 'text', v.nama)}${pilih('Kategori', 'kategori', KATEGORI, v.kategori)}${input('Merek', 'merek', 'text', v.merek)}
    ${pilih('Satuan', 'satuan', [...new Set([...db.toko.satuan, v.satuan])], v.satuan)}${input('Harga beli', 'beli', 'number', v.beli, 'required min="0" step="any"')}${input('Harga jual', 'jual', 'number', v.jual, 'required min="0"')}
    ${input('Jumlah stok', 'stok', 'number', v.stok, 'required min="0" step="1"')}${input('Stok minimum', 'min', 'number', v.min, 'required min="0"')}${input('Tanggal masuk', 'masuk', 'date', v.masuk)}
    <label><input type="checkbox" name="batasUsia" ${v.batasUsia ? 'checked' : ''}> Produk berbatas usia (${USIA_MIN}+)</label>
    <div>Untung per produk: <b id="untung">${rp((v.jual || 0) - (v.beli || 0))}</b></div>
    <button class="utama">Simpan</button><button type="button" data-a="tutup">Batal</button></form>
    <p><small>${p ? 'Perubahan stok/harga beli dicatat sebagai koreksi persediaan.' : 'Stok awal barang baru dicatat sebagai setoran modal berupa barang. Untuk barang yang dibeli, isi stok 0 lalu catat di menu Pembelian.'}</small></p></div>`;
}

// ----- Dialog lihat struk -----
function lihatStruk(t) {
  modal.innerHTML = `<div class="dialog"><img class="struk" src="${gambarStruk(t)}" alt="Struk ${t.no}">
    <p style="text-align:center"><button class="utama" data-a="cetak" data-id="${t.id}">Cetak Struk</button> <button data-a="jpg" data-id="${t.id}">Download JPG</button> <button data-a="tutup">Tutup</button></p></div>`;
}

// ----- Keranjang -----
function tambahKeranjang(id, delta) {
  const p = cariProduk(id);
  const k = ui.keranjang.find(x => x.id === id);
  const qty = (k?.qty || 0) + delta;
  if (qty > p.stok) return pesan('Stok tidak cukup');
  if (qty <= 0) ui.keranjang = ui.keranjang.filter(x => x.id !== id);
  else if (k) k.qty = qty;
  else ui.keranjang.push({ id, qty });
  ui.usiaOk = false;
}

// ----- Unduh laporan bulanan -----
function unduhLaporan(format) {
  const awal = `${ui.tahun}-${pad(ui.bulan)}-01`;
  const akhir = tglLokal(new Date(ui.tahun, ui.bulan, 0));
  const r = laporan(awal, akhir);
  const semua = bagianLaporan(r);
  const kunci = ui.jenis === 'semua' ? Object.keys(semua) : [ui.jenis];
  const nama = `laporan-${ui.jenis}-${ui.tahun}-${pad(ui.bulan)}`;
  if (format === 'csv') return unduh(buatCSV(r), `transaksi-${ui.tahun}-${pad(ui.bulan)}.csv`);
  if (format === 'pdf') return unduh(buatPDF(`${db.toko.nama} - Laporan ${BULAN[ui.bulan - 1]} ${ui.tahun}`, kunci.map(k => semua[k])), nama + '.pdf');
  const lembar = kunci.map(k => ({
    ...semua[k],
    nama: { penjualan: 'Penjualan', labarugi: 'Laba Rugi', ekuitas: 'Ekuitas', neraca: 'Neraca', aruskas: 'Arus Kas', pengeluaran: 'Pengeluaran', pembelian: 'Pembelian', stok: 'Stok Akhir' }[k],
  }));
  if (ui.jenis === 'semua') {
    lembar.push({
      nama: 'Transaksi',
      kepala: ['Nomor', 'Tanggal', 'Metode', 'Subtotal', 'Diskon', 'Total', 'HPP'],
      baris: r.penjualan.map(t => [t.no, t.tgl, t.metode, t.subtotal, t.diskon, t.total, Math.round(t.hpp)]),
    });
  }
  unduh(buatXLSX(lembar), nama + '.xlsx');
}

// ===== AKSI TOMBOL (data-a="...") =====
// Setiap aksi yang mengembalikan false tidak memicu render ulang.
const AKSI = {
  masuk: () => ui.hal = 'dashboard',
  menu: id => { Object.assign(ui, { hal: id, cari: '', kategori: '', merek: '', stok: '' }); window.scrollTo(0, 0); },
  buka: () => { document.querySelector('.sidebar').classList.toggle('buka'); return false; },
  hariIni: () => ui.dari = ui.sampai = tglLokal(),
  tambah: id => tambahKeranjang(id, 1),
  kurang: id => tambahKeranjang(id, -1),
  buang: id => ui.keranjang = ui.keranjang.filter(x => x.id !== id),
  bayar: () => {
    const t = jual({ keranjang: ui.keranjang, diskon: +ui.diskon || 0, bayar: +ui.bayar || 0, metode: ui.metode, usiaOk: ui.usiaOk });
    Object.assign(ui, { keranjang: [], diskon: '', bayar: '', metode: 'Tunai', usiaOk: false });
    pesan('Transaksi berhasil: ' + t.no);
    lihatStruk(t);
  },
  baru: () => { formProduk(); return false; },
  edit: id => { formProduk(cariProduk(id)); return false; },
  hapus: id => {
    if (!confirm(`Hapus ${cariProduk(id).nama}? Sisa stok dicatat sebagai kerugian.`)) return false;
    hapusProduk(id);
  },
  utang: id => {
    const b = db.jurnal.find(j => j.id === +id);
    const n = prompt('Nominal pembayaran utang:', Math.round((b.total - b.dibayar) * 100) / 100);
    if (n === null) return false;
    bayarUtang(+id, +n);
    pesan('Pembayaran utang tercatat');
  },
  periode: id => {
    const d = new Date();
    if (id === 'minggu') d.setDate(d.getDate() - 6);
    ui.lapDari = id === 'bulan' ? awalBulan() : tglLokal(d);
    ui.lapSampai = tglLokal();
  },
  tab: id => ui.tab = id,
  lihat: id => { lihatStruk(db.jurnal.find(j => j.id === +id)); return false; },
  cetak: id => { cetakStruk(db.jurnal.find(j => j.id === +id)); return false; },
  jpg: id => { unduhStruk(db.jurnal.find(j => j.id === +id)); return false; },
  tutup: () => { modal.innerHTML = ''; return false; },
  unduh: id => { unduhLaporan(id); return false; },
  backup: () => {
    unduh(new Blob([JSON.stringify(db)], { type: 'application/json' }), `backup-warung-${tglLokal()}.json`);
    return false;
  },
  reset: () => {
    if (!confirm('Hapus SEMUA data dan kembali ke data contoh?')) return false;
    dbBaru();
    ui.keranjang = [];
    muatLogo();
  },
};

// ===== EVENT =====
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  try { if (AKSI[b.dataset.a](b.dataset.id) !== false) render(); }
  catch (err) { alert(err.message); }
});

document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.ui) {
    ui[el.dataset.ui] = el.type === 'checkbox' ? el.checked : el.value;
    // diskon & uang dibayar diperbarui langsung saat diketik (lihat event "input"), tanpa gambar ulang
    if (!['search', 'number'].includes(el.type)) render();
  } else if (el.dataset.qty) {
    const k = ui.keranjang.find(x => x.id === el.dataset.qty);
    tambahKeranjang(k.id, (Math.floor(+el.value) || 1) - k.qty);
    // ditunda agar klik tombol setelah mengetik tidak hilang
    setTimeout(render, 150);
  } else if ('logo' in el.dataset && el.files[0]) {
    const img = new Image();
    img.onload = async () => {
      const s = Math.min(1, 240 / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = img.width * s; c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      db.toko.logo = c.toDataURL('image/png');
      URL.revokeObjectURL(img.src);
      simpan(); await muatLogo(); render(); pesan('Logo diperbarui');
    };
    img.onerror = () => alert('File gambar tidak bisa dibaca.');
    img.src = URL.createObjectURL(el.files[0]);
  } else if ('restore' in el.dataset && el.files[0]) {
    el.files[0].text().then(async teks => {
      try {
        const d = JSON.parse(teks);
        if (!d.toko || !Array.isArray(d.produk) || !Array.isArray(d.jurnal)) throw 0;
        if (!confirm('Ganti semua data dengan isi file backup?')) return;
        db = d; simpan(); ui.keranjang = []; await muatLogo(); render(); pesan('Data dipulihkan');
      } catch { alert('File backup tidak valid. Gunakan backup dari sumber Anda sendiri.'); }
    });
  }
});

document.addEventListener('input', e => {
  const el = e.target;
  if (el.dataset.ui && el.type === 'search') { ui[el.dataset.ui] = el.value; render(); return; }
  if (['diskon', 'bayar'].includes(el.dataset.ui)) {
    ui[el.dataset.ui] = el.value;
    const total = jumlah(ui.keranjang, k => cariProduk(k.id).jual * k.qty) - (+ui.diskon || 0);
    document.getElementById('totalBayar').textContent = rp(total);
    const k = document.getElementById('kembali');
    if (k) k.innerHTML = teksKembali(total);
  }
  const f = el.form;
  if (f?.dataset.f === 'beli') document.getElementById('totalBeli').textContent = rp(f.qty.value * f.harga.value);
  if (f?.dataset.f === 'produk') document.getElementById('untung').textContent = rp(f.jual.value - f.beli.value);
});

document.addEventListener('submit', e => {
  e.preventDefault();
  const form = e.target, jenis = form.dataset.f;
  const f = Object.fromEntries(new FormData(form));
  try {
    if (jenis === 'beli') beli({ ...f, qty: +f.qty, harga: +f.harga });
    if (jenis === 'biaya') pengeluaran({ ...f, nominal: +f.nominal });
    if (jenis === 'kas') transaksiKas({ ...f, nominal: +f.nominal });
    if (jenis === 'produk') {
      simpanProduk(ui.edit, { ...f, sku: f.sku.trim(), beli: +f.beli, jual: +f.jual, stok: +f.stok, min: +f.min, batasUsia: !!f.batasUsia });
      modal.innerHTML = '';
    }
    if (jenis === 'toko') {
      Object.assign(db.toko, f, { satuan: f.satuan.split(',').map(s => s.trim()).filter(Boolean) });
      simpan();
    }
    render();
    pesan('Berhasil disimpan');
  } catch (err) { alert(err.message); }
});

// Sinkronkan jika data diubah dari tab browser lain
window.addEventListener('storage', e => { if (e.key === KUNCI) { muat(); render(); } });

// ===== MULAI =====
muat();
muatLogo();
render();
setInterval(jam, 1000);
