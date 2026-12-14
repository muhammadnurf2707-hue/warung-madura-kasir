// ===== TAMPILAN SETIAP HALAMAN =====
const MENU = [
  ['dashboard', '🏠 Dashboard'], ['kasir', '🛒 Kasir'], ['barang', '📦 Barang'], ['beli', '🚚 Pembelian'],
  ['biaya', '💸 Pengeluaran'], ['kas', '💰 Modal & Kas'], ['laporan', '📊 Laporan Keuangan'],
  ['unduh', '⬇️ Laporan Bulanan'], ['riwayat', '🧾 Riwayat'], ['atur', '⚙️ Pengaturan'],
];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const awalBulan = () => tglLokal().slice(0, 8) + '01';

// Keadaan tampilan (halaman aktif, filter, keranjang, dll.)
const ui = {
  hal: 'awal', keranjang: [], diskon: '', bayar: '', metode: 'Tunai', usiaOk: false,
  cari: '', kategori: '', merek: '', stok: '', edit: null,
  dari: tglLokal(), sampai: tglLokal(), lapDari: awalBulan(), lapSampai: tglLokal(), tab: 'penjualan',
  rDari: '', rSampai: '', rCari: '', bulan: new Date().getMonth() + 1, tahun: new Date().getFullYear(), jenis: 'semua',
};

// ----- Pembantu HTML -----
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const opsi = (daftar, pilih, semua) => (semua ? `<option value="">${semua}</option>` : '') + daftar.map(d => {
  const [v, l] = Array.isArray(d) ? d : [d, d];
  return `<option value="${esc(v)}" ${String(v) === String(pilih) ? 'selected' : ''}>${esc(l)}</option>`;
}).join('');
const input = (label, name, type = 'text', value = '', attr = 'required') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attr}></label>`;
const pilih = (label, name, daftar, val) => `<label>${label}<select name="${name}">${opsi(daftar, val)}</select></label>`;
const filterInput = (kunci, label, type = 'date') => `<label>${label}<input id="f-${kunci}" type="${type}" data-ui="${kunci}" value="${esc(ui[kunci])}"></label>`;
const stat = (judul, nilai) => `<div class="kartu stat">${judul}<b>${nilai}</b></div>`;
const tabel = (kepala, baris) => `<div class="tabel"><table><tr>${kepala.map(k => `<th>${k}</th>`).join('')}</tr>${baris.join('') || `<tr><td colspan="${kepala.length}">Belum ada data</td></tr>`}</table></div>`;
const tr = (...sel) => `<tr>${sel.map(s => `<td>${s}</td>`).join('')}</tr>`;
const lencanaStok = p => p.stok <= 0 ? '<span class="lencana merah">Habis</span>' : p.stok <= p.min ? '<span class="lencana kuning">Menipis</span>' : '<span class="lencana">Aman</span>';

// ----- Grafik batang SVG -----
function grafik(data, warna = '#059669') {
  const maks = Math.max(1, ...data.map(d => Math.abs(d[1])));
  const ada = data.some(d => d[1] < 0);
  const nol = ada ? 100 : 170, tinggi = ada ? 70 : 140, L = 600 / data.length;
  return `<svg viewBox="0 0 600 190" role="img">${data.map(([label, v], i) => {
    const h = Math.abs(v) / maks * tinggi;
    return `<rect x="${i * L + L * .18}" y="${v >= 0 ? nol - h : nol}" width="${L * .64}" height="${h}" rx="3" fill="${v < 0 ? '#dc2626' : warna}"><title>${label}: ${rp(v)}</title></rect><text x="${i * L + L / 2}" y="188" font-size="17" text-anchor="middle" fill="#47554f">${label}</text>`;
  }).join('')}<line x1="0" x2="600" y1="${nol}" y2="${nol}" stroke="#cbd5d1"/><text x="2" y="16" font-size="17" fill="#47554f">Skala maks: ${rp(maks)}</text></svg>`;
}

function batangLaris(laris) {
  const maks = laris[0]?.qty || 1;
  return laris.slice(0, 8).map(p => `<div class="batang"><span>${esc(p.nama)}</span><span style="width:${p.qty / maks * 100}%"></span><b>${p.qty}</b></div>`).join('') || 'Belum ada penjualan.';
}

const teksKembali = total => ui.bayar === '' ? '' : +ui.bayar >= total ? `Kembalian: <b>${rp(+ui.bayar - total)}</b>` : `<span class="bahaya">Uang kurang ${rp(total - +ui.bayar)}</span>`;

// ===== Halaman =====
const HALAMAN = {
  dashboard() {
    const r = laporan(ui.dari, ui.sampai);
    const hariIni = ui.dari === tglLokal() && ui.sampai === tglLokal();
    const label = hariIni ? 'hari ini' : 'periode';
    const perlu = db.produk.filter(p => p.stok <= p.min);
    const harian = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(ui.sampai + 'T12:00'); d.setDate(d.getDate() - 13 + i);
      const t = tglLokal(d);
      return [i % 2 ? String(d.getDate()) : '', -saldo('penjualan', j => j.tgl === t)];
    });
    const tahun = ui.sampai.slice(0, 4);
    const bulanan = BULAN.map((b, i) => [b.slice(0, 3), laporan(`${tahun}-${pad(i + 1)}-01`, `${tahun}-${pad(i + 1)}-31`)]);
    const masuk = jumlah(METODE, m => r.perMetode[m]) + r.masukLain;
    const keluar = r.keluarBeli + r.keluarBiaya + r.keluarPrive + r.keluarLain;
    return `<h1>Dashboard</h1>
    <div class="filter">${filterInput('dari', 'Dari tanggal')}${filterInput('sampai', 'Sampai tanggal')}<button data-a="hariIni">Hari ini</button></div>
    ${perlu.length ? `<div class="peringatan">🔔 ${perlu.filter(p => p.stok <= 0).length} barang habis dan ${perlu.filter(p => p.stok > 0).length} barang menipis.</div>` : ''}
    <div class="grid">
      ${stat('Penjualan ' + label, rp(r.pendapatan))}${stat('Transaksi ' + label, r.penjualan.length)}
      ${stat('Keuntungan bersih ' + label, rp(r.labaBersih))}${stat('Pengeluaran ' + label, rp(r.beban))}
      ${stat('Produk tersedia', db.produk.filter(p => p.stok > 0).length)}${stat('Stok menipis / habis', perlu.length)}
      ${stat('Pemasukan kas ' + label, rp(masuk))}${stat('Pengeluaran kas ' + label, rp(keluar))}
    </div>
    <div class="dua">
      <div class="kartu"><h2>Penjualan harian (14 hari)</h2>${grafik(harian)}</div>
      <div class="kartu"><h2>Penjualan bulanan ${tahun}</h2>${grafik(bulanan.map(([b, x]) => [b, x.pendapatan]))}</div>
      <div class="kartu"><h2>Keuntungan bersih bulanan ${tahun}</h2>${grafik(bulanan.map(([b, x]) => [b, x.labaBersih]), '#ca8a04')}</div>
      <div class="kartu"><h2>Produk paling laris (periode)</h2>${batangLaris(r.laris)}</div>
    </div>
    <div class="kartu"><h2>Perlu diisi ulang</h2>${tabel(['Barang', 'Stok', 'Minimum', 'Status'], perlu.map(p => tr(esc(p.nama), p.stok, p.min, lencanaStok(p))))}</div>`;
  },

  kasir() {
    const q = ui.cari.toLowerCase();
    const daftar = db.produk.filter(p => (!ui.kategori || p.kategori === ui.kategori) && (p.nama + p.sku + p.merek).toLowerCase().includes(q));
    const isi = ui.keranjang.map(k => ({ ...k, p: cariProduk(k.id) }));
    const subtotal = jumlah(isi, x => x.p.jual * x.qty);
    return `<h1>Kasir</h1><div class="kasir"><div>
      <div class="filter"><input id="f-cari" type="search" data-ui="cari" placeholder="Cari nama / kode barang" value="${esc(ui.cari)}">
      <select id="f-kategori" data-ui="kategori">${opsi(KATEGORI, ui.kategori, 'Semua kategori')}</select></div>
      <div class="produk">${daftar.map(p => `<button data-a="tambah" data-id="${p.id}" ${p.stok > 0 ? '' : 'disabled'}><span>${esc(p.nama)}</span><small>${esc(p.merek)} · ${p.sku}</small><b>${rp(p.jual)}</b><small>Stok ${p.stok} ${esc(p.satuan)} ${p.batasUsia ? `<span class="lencana merah">${USIA_MIN}+</span>` : ''}</small></button>`).join('') || 'Barang tidak ditemukan.'}</div></div>
    <div class="kartu keranjang"><h2>Keranjang</h2>
      ${isi.map(x => `<div class="item"><div><span>${esc(x.p.nama)}</span><button class="bahaya" data-a="buang" data-id="${x.id}" title="Hapus">✕</button></div>
        <div><span><button data-a="kurang" data-id="${x.id}">−</button> <input id="q-${x.id}" type="number" min="1" data-qty="${x.id}" value="${x.qty}"> <button data-a="tambah" data-id="${x.id}">+</button></span><b>${rp(x.p.jual * x.qty)}</b></div></div>`).join('') || '<p>Klik barang untuk menambahkan.</p>'}
      <div class="item"><div><span>Subtotal</span><b>${rp(subtotal)}</b></div></div>
      <label>Diskon (Rp)<input id="f-diskon" type="number" min="0" data-ui="diskon" value="${esc(ui.diskon)}"></label>
      <div class="total"><span>Total</span><span id="totalBayar">${rp(subtotal - (+ui.diskon || 0))}</span></div>
      <label>Metode pembayaran<select id="f-metode" data-ui="metode">${opsi(METODE, ui.metode)}</select></label>
      ${ui.metode === 'Tunai' ? `<label>Uang dibayar<input id="f-bayar" type="number" min="0" data-ui="bayar" value="${esc(ui.bayar)}"></label>
        <p id="kembali">${teksKembali(subtotal - (+ui.diskon || 0))}</p>` : '<p>Pastikan pembayaran sudah diterima sebelum diproses.</p>'}
      ${isi.some(x => x.p.batasUsia) ? `<p class="peringatan"><label><input id="f-usiaOk" type="checkbox" data-ui="usiaOk" ${ui.usiaOk ? 'checked' : ''}> Sudah diperiksa: pembeli berusia ${USIA_MIN} tahun ke atas</label></p>` : ''}
      <button class="utama" style="width:100%" data-a="bayar" ${isi.length ? '' : 'disabled'}>Proses Pembayaran</button>
    </div></div>`;
  },

  barang() {
    const q = ui.cari.toLowerCase();
    const daftar = db.produk.filter(p => (p.nama + p.sku).toLowerCase().includes(q) && (!ui.kategori || p.kategori === ui.kategori) && (!ui.merek || p.merek === ui.merek)
      && (!ui.stok || (ui.stok === 'habis' ? p.stok <= 0 : p.stok > 0 && p.stok <= p.min)))
      .sort((a, b) => KATEGORI.indexOf(a.kategori) - KATEGORI.indexOf(b.kategori) || a.merek.localeCompare(b.merek));
    const baris = [];
    let kat;
    daftar.forEach(p => {
      if (p.kategori !== kat) { kat = p.kategori; baris.push(`<tr class="tebal"><td colspan="10">${kat}</td></tr>`); }
      baris.push(tr(p.sku, `${esc(p.nama)} ${p.batasUsia ? `<span class="lencana merah">${USIA_MIN}+</span>` : ''}<br><small>${esc(p.merek)}</small>`, esc(p.satuan), rp(p.beli), rp(p.jual), rp(p.jual - p.beli), `${p.stok} / min ${p.min} ${lencanaStok(p)}`, p.masuk, rp(p.stok * p.beli),
        `<button data-a="edit" data-id="${p.id}">Edit</button> <button class="bahaya" data-a="hapus" data-id="${p.id}">Hapus</button>`));
    });
    return `<h1>Manajemen Barang</h1>
    <div class="grid">${stat('Jenis barang', db.produk.length)}${stat('Nilai persediaan', rp(jumlah(db.produk, p => p.stok * p.beli)))}${stat('Hampir habis', db.produk.filter(p => p.stok > 0 && p.stok <= p.min).length)}${stat('Habis', db.produk.filter(p => p.stok <= 0).length)}</div>
    <div class="filter"><button class="utama" data-a="baru">+ Tambah barang</button>
      <input id="f-cari" type="search" data-ui="cari" placeholder="Cari nama / kode" value="${esc(ui.cari)}">
      <select id="f-kategori" data-ui="kategori">${opsi(KATEGORI, ui.kategori, 'Semua kategori')}</select>
      <select id="f-merek" data-ui="merek">${opsi([...new Set(db.produk.map(p => p.merek))].sort(), ui.merek, 'Semua merek')}</select>
      <select id="f-stok" data-ui="stok">${opsi([['menipis', 'Hampir habis'], ['habis', 'Habis']], ui.stok, 'Semua stok')}</select></div>
    <div class="kartu">${tabel(['SKU', 'Produk / Merek', 'Satuan', 'Harga beli', 'Harga jual', 'Untung/unit', 'Stok', 'Tgl masuk', 'Nilai', 'Aksi'], baris)}</div>`;
  },

  beli() {
    const riwayat = db.jurnal.filter(j => j.jenis === 'beli').reverse();
    return `<h1>Pembelian & Stok Masuk</h1>
    <form class="kartu form" data-f="beli">
      ${input('Nama pemasok', 'pemasok')}${input('Tanggal pembelian', 'tgl', 'date', tglLokal())}
      ${pilih('Barang (merek)', 'idProduk', db.produk.map(p => [p.id, `${p.nama} — ${p.merek} (stok ${p.stok})`]))}
      ${input('Jumlah', 'qty', 'number', '', 'required min="1" step="1"')}${input('Harga beli per satuan', 'harga', 'number', '', 'required min="1" step="any"')}
      ${pilih('Metode pembayaran', 'metode', METODE)}${pilih('Status', 'status', ['Lunas', 'Utang'])}
      <div>Total: <b id="totalBeli">Rp 0</b></div><button class="utama">Konfirmasi pembelian</button>
    </form>
    <div class="grid">${stat('Saldo kas', rp(saldo('kas')))}${stat('Total utang usaha', rp(-saldo('utang')))}</div>
    <div class="kartu"><h2>Riwayat pembelian</h2>${tabel(['Tanggal', 'Pemasok', 'Barang', 'Merek', 'Jml', 'Harga', 'Total', 'Metode', 'Status', 'Aksi'],
      riwayat.map(b => tr(b.tgl, esc(b.pemasok), esc(b.nama), esc(b.merek), b.qty, rp(b.harga), rp(b.total), b.metode, b.status === 'Lunas' ? '<span class="lencana">Lunas</span>' : `<span class="lencana kuning">Utang ${rp(b.total - b.dibayar)}</span>`,
        b.status === 'Utang' ? `<button data-a="utang" data-id="${b.id}">Bayar utang</button>` : '')))}</div>`;
  },

  biaya() {
    const daftar = db.jurnal.filter(j => j.jenis === 'biaya').reverse();
    return `<h1>Pengeluaran Operasional</h1>
    <form class="kartu form" data-f="biaya">
      ${input('Tanggal', 'tgl', 'date', tglLokal())}${pilih('Kategori', 'kategori', KAT_BIAYA)}${input('Keterangan', 'ket')}
      ${input('Nominal', 'nominal', 'number', '', 'required min="1"')}${pilih('Metode pembayaran', 'metode', METODE)}<button class="utama">Simpan</button>
    </form>
    <div class="kartu">${tabel(['Tanggal', 'Kategori', 'Keterangan', 'Metode', 'Nominal'], daftar.map(b => tr(b.tgl, b.kategori, esc(b.ket), b.metode, rp(b.nominal))))}</div>`;
  },

  kas() {
    const daftar = db.jurnal.filter(j => JENIS_KAS[j.jenis] && j.nominal).reverse();
    return `<h1>Modal & Kas</h1>
    <div class="grid">${stat('Saldo kas & bank', rp(saldo('kas')))}${stat('Piutang', rp(saldo('piutang')))}${stat('Aset lain', rp(saldo('aset')))}</div>
    <form class="kartu form" data-f="kas">
      ${pilih('Jenis', 'tipe', Object.entries(JENIS_KAS).map(([k, v]) => [k, v[0]]))}${input('Tanggal', 'tgl', 'date', tglLokal())}
      ${input('Keterangan', 'ket', 'text', '', '')}${input('Nominal', 'nominal', 'number', '', 'required min="1"')}<button class="utama">Simpan</button>
    </form>
    <div class="kartu">${tabel(['Tanggal', 'Jenis', 'Keterangan', 'Nominal'], daftar.map(j => tr(j.tgl, JENIS_KAS[j.jenis][0], esc(j.ket), rp(j.nominal))))}</div>`;
  },

  laporan() {
    const r = laporan(ui.lapDari, ui.lapSampai);
    const s = bagianLaporan(r)[ui.tab];
    const tabs = [['penjualan', 'Penjualan'], ['labarugi', 'Laba Rugi'], ['ekuitas', 'Perubahan Ekuitas'], ['neraca', 'Neraca'], ['aruskas', 'Arus Kas']];
    const seimbang = Math.abs(r.totalAset - r.totalPasiva) < 1;
    const harian = {};
    r.penjualan.forEach(t => { const h = harian[t.tgl] ||= [0, 0]; h[0]++; h[1] += t.total; });
    return `<h1>Laporan Keuangan</h1>
    <div class="filter">${filterInput('lapDari', 'Dari')}${filterInput('lapSampai', 'Sampai')}
      <button data-a="periode" data-id="hari">Harian</button><button data-a="periode" data-id="minggu">Mingguan</button><button data-a="periode" data-id="bulan">Bulanan</button></div>
    <div class="filter">${tabs.map(([k, l]) => `<button class="${ui.tab === k ? 'utama' : ''}" data-a="tab" data-id="${k}">${l}</button>`).join('')}</div>
    <div class="kartu"><h2>${s.judul} (${r.dari} s.d. ${r.sampai})</h2>
      ${tabel(s.kepala, s.baris.map(([a, v]) => `<tr class="${a === a.toUpperCase() ? 'tebal' : ''}"><td>${esc(a)}</td><td class="kanan">${a === 'Jumlah transaksi' ? v : rp(v)}</td></tr>`))}
      ${ui.tab === 'neraca' ? `<p>${seimbang ? '✅ <b>SEIMBANG</b>: Aset = Liabilitas + Ekuitas' : '❌ Tidak seimbang'}</p>` : ''}
    </div>
    ${ui.tab === 'penjualan' ? `<div class="dua"><div class="kartu"><h2>Rincian per hari</h2>${tabel(['Tanggal', 'Transaksi', 'Pendapatan'], Object.entries(harian).map(([t, [n, v]]) => tr(t, n, rp(v))))}</div><div class="kartu"><h2>Produk paling laris</h2>${batangLaris(r.laris)}</div></div>` : ''}`;
  },

  unduh() {
    const tahunIni = new Date().getFullYear();
    return `<h1>Download Laporan Bulanan</h1>
    <div class="kartu"><div class="filter">
      <label>Bulan<select id="f-bulan" data-ui="bulan">${opsi(BULAN.map((b, i) => [i + 1, b]), ui.bulan)}</select></label>
      <label>Tahun<select id="f-tahun" data-ui="tahun">${opsi(Array.from({ length: 6 }, (_, i) => tahunIni - i), ui.tahun)}</select></label>
      <label>Jenis laporan<select id="f-jenis" data-ui="jenis">${opsi([['semua', 'Paket lengkap'], ...Object.entries(bagianLaporan(laporan('', ''))).map(([k, v]) => [k, v.judul.replace(/ per $/, '')])], ui.jenis)}</select></label></div>
      <p><button class="utama" data-a="unduh" data-id="pdf">Download Laporan PDF</button> <button class="utama" data-a="unduh" data-id="xlsx">Download Excel (.xlsx)</button> <button data-a="unduh" data-id="csv">Download CSV transaksi</button></p>
      <p>Paket lengkap berisi ringkasan penjualan, laba rugi, perubahan ekuitas, neraca, arus kas, rekap pengeluaran, rekap pembelian, dan stok akhir bulan.</p></div>`;
  },

  riwayat() {
    const q = ui.rCari.toLowerCase();
    const daftar = db.jurnal.filter(j => j.jenis === 'jual' && (!ui.rDari || j.tgl >= ui.rDari) && (!ui.rSampai || j.tgl <= ui.rSampai) && j.no.toLowerCase().includes(q)).reverse();
    return `<h1>Riwayat Transaksi</h1>
    <div class="filter">${filterInput('rDari', 'Dari')}${filterInput('rSampai', 'Sampai')}${filterInput('rCari', 'Cari nomor transaksi', 'search')}</div>
    <div class="kartu">${tabel(['Nomor', 'Waktu', 'Barang dibeli', 'Metode', 'Total', 'Struk'], daftar.map(t => tr(t.no, new Date(t.waktu).toLocaleString('id-ID'), t.items.map(i => `${esc(i.nama)} ×${i.qty}`).join('<br>'), t.metode, `<b>${rp(t.total)}</b>`,
      `<button data-a="lihat" data-id="${t.id}">Lihat struk</button> <button data-a="cetak" data-id="${t.id}">Cetak</button> <button data-a="jpg" data-id="${t.id}">JPG</button>`)))}</div>`;
  },

  atur() {
    const t = db.toko;
    return `<h1>Pengaturan Toko</h1>
    <form class="kartu form" data-f="toko">
      ${input('Nama toko', 'nama', 'text', t.nama)}${input('Alamat', 'alamat', 'text', t.alamat)}${input('Nomor telepon', 'telp', 'text', t.telp)}${input('Nama kasir', 'kasir', 'text', t.kasir)}
      ${input('Informasi di bawah struk', 'catatan', 'text', t.catatan, '')}${pilih('Lebar kertas struk', 'lebar', [['58', '58 mm'], ['80', '80 mm']], t.lebar)}
      ${input('Satuan produk (pisahkan koma)', 'satuan', 'text', t.satuan.join(', '))}
      <label>Logo toko<input type="file" accept="image/*" data-logo></label>
      <button class="utama">Simpan pengaturan</button>
    </form>
    <div class="kartu"><h2>Backup & data</h2><p>Data tersimpan di browser ini saja. Lakukan backup secara rutin.</p>
      <p><button data-a="backup">Backup data</button> <button class="bahaya" data-a="reset">Reset ke data contoh</button></p>
      <label>Restore dari file backup<input type="file" accept=".json" data-restore></label></div>`;
  },
};
