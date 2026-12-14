// ===== DATA, PENYIMPANAN, DAN LOGIKA AKUNTANSI =====
// Setiap kejadian disimpan sebagai jurnal berpasangan (debit positif, kredit negatif).
// Total tiap jurnal selalu 0, sehingga neraca otomatis seimbang.
const KUNCI = 'warung-madura-pos-v1';

const KATEGORI = ['Makanan & Mie Instan', 'Minuman', 'Sembako', 'Mandi & Kebersihan', 'Kebutuhan Rumah Tangga', 'Rokok & Lainnya'];
const KAT_BIAYA = ['Listrik', 'Air', 'Transportasi', 'Biaya kebersihan', 'Sewa tempat', 'Biaya lainnya'];
const METODE = ['Tunai', 'Transfer', 'QRIS'];
const USIA_MIN = 21;

// ----- Fungsi bantu -----
const pad = n => String(n).padStart(2, '0');
const tglLokal = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const rp = n => (Math.round(n) < 0 ? '-' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
const jumlah = (arr, f) => arr.reduce((t, x) => t + f(x), 0);

// ----- Data contoh -----
// Format: indeks kategori | merek | nama | satuan | harga beli | harga jual | stok | minimum
const CONTOH = `0|Indomie|Indomie Goreng|bungkus|2800|3500|60|20
0|Mie Sedaap|Mie Sedaap Soto|bungkus|2700|3500|40|15
0|Sarimi|Sarimi Ayam Bawang|bungkus|2500|3000|30|10
0|Pop Mie|Pop Mie Ayam|cup|4500|6000|24|8
0|Supermi|Supermi Ayam Bawang|bungkus|2500|3000|8|10
0|Chitato|Chitato Sapi Panggang|bungkus|8500|11000|15|5
1|Aqua|Aqua 600 ml|botol|2500|4000|48|12
1|Le Minerale|Le Minerale 600 ml|botol|2400|3500|36|12
1|Teh Pucuk|Teh Pucuk Harum 350 ml|botol|2800|4000|30|10
1|Teh Botol Sosro|Teh Botol Sosro 450 ml|botol|4500|6000|24|8
1|Sprite|Sprite 390 ml|botol|4000|5500|18|6
1|Coca-Cola|Coca-Cola 390 ml|botol|4000|5500|18|6
1|Fanta|Fanta Stroberi 390 ml|botol|4000|5500|4|6
2|Lokal|Beras Medium|kg|12500|14000|50|10
2|Gulaku|Gula Pasir|kg|16000|18000|20|5
2|Bimoli|Minyak Goreng 1 L|liter|17000|19500|24|6
2|Segitiga Biru|Tepung Terigu|kg|11000|13000|15|5
2|Lokal|Telur Ayam|kg|26000|29000|10|3
2|Refina|Garam Halus 250 g|bungkus|2500|3500|20|5
3|Lifebuoy|Sabun Lifebuoy|pcs|3800|5000|20|5
3|Lux|Sabun Lux|pcs|4000|5500|18|5
3|Pepsodent|Pepsodent 75 g|pcs|6500|8500|12|4
3|Rinso|Rinso Bubuk 700 g|bungkus|19000|23000|10|3
3|Sunlight|Sunlight Jeruk Nipis|bungkus|9000|11500|14|4
3|Soklin|Soklin Lantai|bungkus|6000|8000|3|4
4|Pertamina|Gas LPG 3 kg|tabung|19000|23000|8|3
4|Paseo|Tisu Paseo|pack|9500|12500|12|4
4|Daia|Deterjen Daia|bungkus|5000|6500|15|5
4|Wings|Sabun Cuci Batang|pcs|3000|4000|16|5
4|Tokai|Korek Api Gas|pcs|2000|3000|30|10
4|Lokal|Kantong Plastik|pack|3500|5000|0|5
5|Gudang Garam|Gudang Garam Filter 12|bungkus|23000|26000|20|5
5|Djarum|Djarum Super 12|bungkus|22000|25000|20|5
5|Sampoerna|Sampoerna Mild 16|bungkus|31000|35000|15|5
5|Marlboro|Marlboro Merah 20|bungkus|45000|50000|10|3`;

// ----- Basis data (disimpan di localStorage) -----
let db;

function dbBaru() {
  db = {
    toko: {
      nama: 'WARUNG MADURA',
      alamat: 'Jl. Contoh No. 1, Indonesia',
      telp: '0812-0000-0000',
      kasir: 'Admin',
      catatan: 'Barang yang sudah dibeli tidak dapat ditukar',
      logo: '',
      lebar: '58',
      satuan: ['pcs', 'botol', 'bungkus', 'kg', 'liter', 'dus', 'pack', 'cup', 'tabung'],
    },
    produk: [],
    jurnal: [],
    seq: 0,
  };
  catat('modal_awal', tglLokal(), 'Modal awal (kas)', [['kas', 5000000], ['modal', -5000000]]);
  CONTOH.split('\n').forEach((baris, i) => {
    const [k, merek, nama, satuan, beli, jual, stok, min] = baris.split('|');
    const p = {
      id: 'P' + (i + 1),
      sku: 'WM' + String(i + 1).padStart(3, '0'),
      nama, merek, satuan,
      kategori: KATEGORI[+k],
      beli: +beli, jual: +jual, stok: +stok, min: +min,
      masuk: tglLokal(),
      batasUsia: +k === 5,
    };
    db.produk.push(p);
    if (p.stok) {
      catat('modal_awal', tglLokal(), 'Stok awal ' + nama,
        [['persediaan', p.stok * p.beli], ['modal', -p.stok * p.beli]],
        { mutasi: [mutasi(p, p.stok, p.stok * p.beli)] });
    }
  });
  simpan();
}

function muat() {
  try { db = JSON.parse(localStorage.getItem(KUNCI)); } catch { db = null; }
  if (!db) dbBaru();
}

function simpan() {
  try { localStorage.setItem(KUNCI, JSON.stringify(db)); }
  catch { alert('Data GAGAL disimpan (penyimpanan browser penuh atau diblokir). Segera lakukan Backup.'); }
}

const mutasi = (p, qty, nilai) => ({ id: p.id, sku: p.sku, nama: p.nama, merek: p.merek, satuan: p.satuan, qty, nilai });
const cariProduk = id => db.produk.find(p => p.id === id);

function catat(jenis, tgl, ket, baris, extra = {}) {
  const j = { id: ++db.seq, jenis, tgl, waktu: new Date().toISOString(), ket, baris, ...extra };
  db.jurnal.push(j);
  return j;
}

// Saldo akun untuk jurnal yang lolos filter
function saldo(akun, filter = () => true) {
  let t = 0;
  for (const j of db.jurnal) if (filter(j)) for (const [a, v] of j.baris) if (a === akun) t += v;
  return t;
}

function cekKas(nominal) {
  const kas = saldo('kas');
  if (nominal > kas + 0.01) throw new Error(`Saldo kas tidak cukup (tersedia ${rp(kas)}). Tambah modal dulu di menu Modal & Kas.`);
}

function cekTanggal(tgl) {
  if (!tgl || tgl > tglLokal()) throw new Error('Tanggal wajib diisi dan tidak boleh di masa depan.');
}

// ===== TRANSAKSI =====
function jual({ keranjang, diskon, bayar, metode, usiaOk }) {
  const items = keranjang.map(({ id, qty }) => {
    const p = cariProduk(id);
    if (!p) throw new Error('Ada produk yang sudah dihapus.');
    if (!Number.isInteger(qty) || qty < 1) throw new Error('Jumlah ' + p.nama + ' tidak valid.');
    if (qty > p.stok) throw new Error(`Stok ${p.nama} hanya ${p.stok}.`);
    if (p.batasUsia && !usiaOk) throw new Error(`Konfirmasi dulu usia pembeli minimal ${USIA_MIN} tahun.`);
    return { p, qty };
  });
  if (!items.length) throw new Error('Keranjang masih kosong.');
  const subtotal = jumlah(items, x => x.p.jual * x.qty);
  if (diskon < 0 || diskon > subtotal) throw new Error('Diskon tidak valid.');
  const total = subtotal - diskon;
  if (metode !== 'Tunai') bayar = total;
  if (bayar < total) throw new Error('Uang pembayaran kurang ' + rp(total - bayar));
  const hpp = jumlah(items, x => x.p.beli * x.qty);
  const tgl = tglLokal();
  const urut = db.jurnal.filter(j => j.jenis === 'jual' && j.tgl === tgl).length + 1;
  const j = catat('jual', tgl, 'Penjualan', [['kas', total], ['penjualan', -total], ['hpp', hpp], ['persediaan', -hpp]], {
    no: `TRX-${tgl.replace(/-/g, '')}-${String(urut).padStart(4, '0')}`,
    metode, subtotal, diskon, total, bayar, kembali: bayar - total, hpp, kasir: db.toko.kasir,
    items: items.map(({ p, qty }) => ({ id: p.id, sku: p.sku, nama: p.nama, merek: p.merek, qty, harga: p.jual, beli: p.beli, subtotal: p.jual * qty })),
    mutasi: items.map(({ p, qty }) => mutasi(p, -qty, -p.beli * qty)),
  });
  items.forEach(({ p, qty }) => p.stok -= qty);
  simpan();
  return j;
}

// Pembelian: menambah persediaan (harga rata-rata tertimbang), bukan beban
function beli({ pemasok, tgl, idProduk, qty, harga, metode, status }) {
  const p = cariProduk(idProduk);
  cekTanggal(tgl);
  if (!p) throw new Error('Pilih barang.');
  if (!pemasok.trim()) throw new Error('Nama pemasok wajib diisi.');
  if (!Number.isInteger(qty) || qty < 1 || !(harga > 0)) throw new Error('Jumlah dan harga harus lebih dari 0.');
  const total = qty * harga;
  if (status === 'Lunas') cekKas(total);
  p.beli = (p.stok * p.beli + total) / (p.stok + qty);
  p.stok += qty;
  p.masuk = tgl;
  catat('beli', tgl, 'Pembelian ' + p.nama, [['persediaan', total], [status === 'Lunas' ? 'kas' : 'utang', -total]],
    { pemasok, nama: p.nama, merek: p.merek, qty, harga, total, metode, status, dibayar: status === 'Lunas' ? total : 0, mutasi: [mutasi(p, qty, total)] });
  simpan();
}

function bayarUtang(idBeli, nominal) {
  const b = db.jurnal.find(j => j.id === idBeli);
  const sisa = b.total - b.dibayar;
  if (!(nominal > 0) || nominal > sisa) throw new Error('Nominal harus antara 1 dan ' + rp(sisa));
  cekKas(nominal);
  b.dibayar += nominal;
  if (b.dibayar >= b.total) b.status = 'Lunas';
  catat('bayar_utang', tglLokal(), 'Bayar utang ke ' + b.pemasok, [['utang', nominal], ['kas', -nominal]]);
  simpan();
}

function pengeluaran({ tgl, kategori, ket, nominal, metode }) {
  cekTanggal(tgl);
  if (!(nominal > 0)) throw new Error('Nominal harus lebih dari 0.');
  cekKas(nominal);
  catat('biaya', tgl, ket, [['beban', nominal], ['kas', -nominal]], { kategori, nominal, metode });
  simpan();
}

// Jenis transaksi kas: [label, akun debit, akun kredit]
const JENIS_KAS = {
  modal: ['Tambahan modal', 'kas', 'modal'],
  prive: ['Prive (ambil uang pemilik)', 'prive', 'kas'],
  lain: ['Kas masuk lainnya', 'kas', 'lain'],
  piutang: ['Beri piutang / kasbon', 'piutang', 'kas'],
  lunas: ['Terima pelunasan piutang', 'kas', 'piutang'],
  aset: ['Beli aset lain (etalase, kulkas, dll.)', 'aset', 'kas'],
};

function transaksiKas({ tipe, tgl, ket, nominal }) {
  const [label, debit, kredit] = JENIS_KAS[tipe];
  cekTanggal(tgl);
  if (!(nominal > 0)) throw new Error('Nominal harus lebih dari 0.');
  if (kredit === 'kas') cekKas(nominal);
  if (tipe === 'lunas' && nominal > saldo('piutang')) throw new Error('Melebihi saldo piutang ' + rp(saldo('piutang')));
  catat(tipe, tgl, ket || label, [[debit, nominal], [kredit, -nominal]], { nominal });
  simpan();
}

// Tambah / ubah barang. Selisih nilai stok dicatat otomatis agar neraca tetap cocok.
function simpanProduk(id, f) {
  if (db.produk.some(p => p.id !== id && p.sku.toLowerCase() === f.sku.toLowerCase())) throw new Error('Kode SKU sudah dipakai.');
  if ([f.beli, f.jual, f.stok, f.min].some(n => !(n >= 0)) || !Number.isInteger(f.stok)) throw new Error('Harga dan stok tidak valid.');
  const lama = id && cariProduk(id);
  const p = lama || { id: 'P' + Date.now() };
  const nilaiLama = lama ? lama.stok * lama.beli : 0;
  const stokLama = lama ? lama.stok : 0;
  Object.assign(p, f);
  const selisih = p.stok * p.beli - nilaiLama;
  if (!lama) db.produk.push(p);
  if (selisih || p.stok !== stokLama) {
    catat(lama ? 'koreksi' : 'modal', tglLokal(), (lama ? 'Koreksi stok ' : 'Setoran barang ') + p.nama,
      [['persediaan', selisih], [lama ? 'selisih' : 'modal', -selisih]], { mutasi: [mutasi(p, p.stok - stokLama, selisih)] });
  }
  simpan();
}

function hapusProduk(id) {
  const p = cariProduk(id);
  const nilai = p.stok * p.beli;
  if (p.stok) catat('koreksi', tglLokal(), 'Hapus barang ' + p.nama, [['selisih', nilai], ['persediaan', -nilai]], { mutasi: [mutasi(p, -p.stok, -nilai)] });
  db.produk = db.produk.filter(x => x.id !== id);
  simpan();
}

// ===== LAPORAN (selalu dihitung ulang dari jurnal) =====
function laporan(dari, sampai) {
  const dalam = j => j.tgl >= dari && j.tgl <= sampai;
  const sd = j => j.tgl <= sampai;
  const sebelum = j => j.tgl < dari;
  const J = db.jurnal.filter(dalam);
  const penjualan = J.filter(j => j.jenis === 'jual');

  // Laba rugi
  const pendapatan = -saldo('penjualan', dalam);
  const hpp = saldo('hpp', dalam);
  const labaKotor = pendapatan - hpp;
  const beban = saldo('beban', dalam);
  const selisih = saldo('selisih', dalam);
  const lain = -saldo('lain', dalam);
  const labaBersih = labaKotor - beban - selisih + lain;

  // Perubahan ekuitas
  const labaSd = f => -['penjualan', 'hpp', 'beban', 'selisih', 'lain'].reduce((t, a) => t + saldo(a, f), 0);
  const ekuitasSebelum = -saldo('modal', sebelum) - saldo('prive', sebelum) + labaSd(sebelum);
  const setoranAwal = -saldo('modal', j => dalam(j) && j.jenis === 'modal_awal');
  const modalAwal = ekuitasSebelum + setoranAwal;
  const tambahan = -saldo('modal', dalam) - setoranAwal;
  const prive = saldo('prive', dalam);
  const modalAkhir = modalAwal + tambahan + labaBersih - prive;

  // Neraca
  const kas = saldo('kas', sd), persediaan = saldo('persediaan', sd), piutang = saldo('piutang', sd), aset = saldo('aset', sd);
  const utang = -saldo('utang', sd);

  // Arus kas
  const arus = f => jumlah(J.filter(f), j => jumlah(j.baris.filter(b => b[0] === 'kas'), b => b[1]));
  const perMetode = Object.fromEntries(METODE.map(m => [m, arus(j => j.jenis === 'jual' && j.metode === m)]));
  const kasAwal = saldo('kas', sebelum) + arus(j => j.jenis === 'modal_awal');
  const masukLain = arus(j => ['modal', 'lain', 'lunas'].includes(j.jenis));
  const keluarBeli = -arus(j => ['beli', 'bayar_utang'].includes(j.jenis));
  const keluarBiaya = -arus(j => j.jenis === 'biaya');
  const keluarPrive = -arus(j => j.jenis === 'prive');
  const keluarLain = -arus(j => ['piutang', 'aset'].includes(j.jenis));

  // Produk terlaris
  const laris = {};
  penjualan.forEach(t => t.items.forEach(i => {
    const x = laris[i.id] ||= { nama: i.nama, merek: i.merek, qty: 0, nilai: 0 };
    x.qty += i.qty; x.nilai += i.subtotal;
  }));

  // Stok per tanggal akhir periode
  const stok = {};
  db.jurnal.filter(sd).forEach(j => (j.mutasi || []).forEach(m => {
    const x = stok[m.id] ||= { ...m, qty: 0, nilai: 0 };
    Object.assign(x, { sku: m.sku, nama: m.nama, merek: m.merek, satuan: m.satuan });
    x.qty += m.qty; x.nilai += m.nilai;
  }));

  return {
    dari, sampai, penjualan, jurnal: J, pendapatan, hpp, labaKotor, beban, selisih, lain, labaBersih,
    modalAwal, tambahan, prive, modalAkhir,
    kas, persediaan, piutang, aset, utang, totalAset: kas + persediaan + piutang + aset, totalPasiva: utang + modalAkhir,
    perMetode, kasAwal, masukLain, keluarBeli, keluarBiaya, keluarPrive, keluarLain,
    kasAkhir: kasAwal + jumlah(METODE, m => perMetode[m]) + masukLain - keluarBeli - keluarBiaya - keluarPrive - keluarLain,
    laris: Object.values(laris).sort((a, b) => b.qty - a.qty),
    stok: Object.values(stok).filter(s => s.qty).sort((a, b) => a.sku.localeCompare(b.sku)),
    biaya: J.filter(j => j.jenis === 'biaya'), pembelian: J.filter(j => j.jenis === 'beli'),
  };
}

// Susunan tabel laporan, dipakai di layar, PDF, dan Excel
function bagianLaporan(r) {
  const n = v => Math.round(v) || 0;
  const minus = v => -Math.round(v) || 0;
  return {
    penjualan: { judul: 'Ringkasan Penjualan', kepala: ['Uraian', 'Nilai'], baris: [['Jumlah transaksi', r.penjualan.length], ['Total pendapatan', n(r.pendapatan)], ['Total diskon', n(jumlah(r.penjualan, t => t.diskon))], ...r.laris.slice(0, 5).map((p, i) => [`Terlaris ${i + 1}: ${p.nama} (${p.qty})`, n(p.nilai)])] },
    labarugi: { judul: 'Laporan Laba Rugi', kepala: ['Akun', 'Nilai'], baris: [['Penjualan bersih', n(r.pendapatan)], ['Harga pokok penjualan (HPP)', minus(r.hpp)], ['LABA KOTOR', n(r.labaKotor)], ['Beban operasional', minus(r.beban)], ['Kerugian selisih persediaan', minus(r.selisih)], ['Pendapatan lain', n(r.lain)], ['LABA BERSIH', n(r.labaBersih)]] },
    ekuitas: { judul: 'Laporan Perubahan Ekuitas', kepala: ['Akun', 'Nilai'], baris: [['Modal awal', n(r.modalAwal)], ['Tambahan modal', n(r.tambahan)], ['Laba / rugi bersih', n(r.labaBersih)], ['Prive', minus(r.prive)], ['MODAL AKHIR', n(r.modalAkhir)]] },
    neraca: { judul: 'Neraca per ' + r.sampai, kepala: ['Akun', 'Nilai'], baris: [['Kas & Bank', n(r.kas)], ['Persediaan barang', n(r.persediaan)], ['Piutang usaha', n(r.piutang)], ['Aset lainnya', n(r.aset)], ['TOTAL ASET', n(r.totalAset)], ['Utang usaha', n(r.utang)], ['Modal akhir', n(r.modalAkhir)], ['TOTAL LIABILITAS + EKUITAS', n(r.totalPasiva)]] },
    aruskas: { judul: 'Laporan Arus Kas', kepala: ['Uraian', 'Nilai'], baris: [['SALDO KAS AWAL', n(r.kasAwal)], ...METODE.map(m => ['Penjualan ' + m.toLowerCase(), n(r.perMetode[m])]), ['Kas masuk lainnya', n(r.masukLain)], ['Pembelian barang & bayar utang', minus(r.keluarBeli)], ['Biaya operasional', minus(r.keluarBiaya)], ['Prive', minus(r.keluarPrive)], ['Piutang & aset lain', minus(r.keluarLain)], ['SALDO KAS AKHIR', n(r.kasAkhir)]] },
    pengeluaran: { judul: 'Rekap Pengeluaran', kepala: ['Tanggal', 'Kategori', 'Keterangan', 'Metode', 'Nominal'], baris: r.biaya.map(b => [b.tgl, b.kategori, b.ket, b.metode, b.nominal]) },
    pembelian: { judul: 'Rekap Pembelian Barang', kepala: ['Tanggal', 'Pemasok', 'Barang', 'Jumlah', 'Total', 'Status'], baris: r.pembelian.map(b => [b.tgl, b.pemasok, b.nama, b.qty, n(b.total), b.status]) },
    stok: { judul: 'Daftar Stok per ' + r.sampai, kepala: ['SKU', 'Barang', 'Stok', 'Satuan', 'Nilai'], baris: r.stok.map(s => [s.sku, s.nama, s.qty, s.satuan, n(s.nilai)]) },
  };
}
