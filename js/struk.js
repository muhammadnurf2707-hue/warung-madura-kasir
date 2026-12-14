// ===== STRUK: digambar di canvas, dipakai untuk lihat, cetak, dan JPG =====
let logoSiap;

// Logo bawaan (dibuat otomatis jika toko belum mengunggah logo)
function logoBawaan() {
  const c = document.createElement('canvas');
  c.width = c.height = 200;
  const g = c.getContext('2d');
  g.fillStyle = '#064e3b'; g.beginPath(); g.arc(100, 100, 98, 0, 7); g.fill();
  g.strokeStyle = '#facc15'; g.lineWidth = 7; g.beginPath(); g.arc(100, 100, 86, 0, 7); g.stroke();
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = 'bold 68px sans-serif'; g.fillText('WM', 100, 112);
  g.fillStyle = '#facc15'; g.font = 'bold 20px sans-serif'; g.fillText('MADURA', 100, 148);
  return c.toDataURL();
}

const logoSrc = () => db.toko.logo || logoBawaan();

function muatLogo() {
  return new Promise(ok => {
    logoSiap = new Image();
    logoSiap.onload = logoSiap.onerror = () => ok();
    logoSiap.src = logoSrc();
  });
}

function canvasStruk(t) {
  const W = db.toko.lebar === '80' ? 576 : 384, pinggir = 14, SKALA = 2;
  const c = document.createElement('canvas');
  const ukur = c.getContext('2d');
  const ops = [];
  let y = 14;
  const font = tebal => `${tebal ? 'bold ' : ''}${W > 400 ? 22 : 19}px "Courier New", monospace`;
  const tinggi = W > 400 ? 28 : 25;
  const tulis = (s, x, rata, tebal, posisi) => ops.push(g => { g.font = font(tebal); g.textAlign = rata; g.fillText(s, x, posisi); });

  // Pecah teks panjang menjadi beberapa baris sesuai lebar kertas
  const bungkus = (s, lebar, tebal) => {
    ukur.font = font(tebal);
    const hasil = [];
    let baris = '';
    for (const kata of String(s).split(/\s+/)) {
      const coba = baris ? baris + ' ' + kata : kata;
      if (ukur.measureText(coba).width <= lebar) { baris = coba; continue; }
      if (baris) hasil.push(baris);
      baris = kata;
      while (ukur.measureText(baris).width > lebar && baris.length > 1) {
        let n = baris.length - 1;
        while (n > 1 && ukur.measureText(baris.slice(0, n)).width > lebar) n--;
        hasil.push(baris.slice(0, n)); baris = baris.slice(n);
      }
    }
    if (baris) hasil.push(baris);
    return hasil;
  };
  const tengah = (s, tebal) => bungkus(s, W - 2 * pinggir, tebal).forEach(b => { y += tinggi; tulis(b, W / 2, 'center', tebal, y); });
  const kiri = s => bungkus(s, W - 2 * pinggir).forEach(b => { y += tinggi; tulis(b, pinggir, 'left', false, y); });
  const duaSisi = (a, b, tebal) => {
    ukur.font = font(tebal);
    if (ukur.measureText(a + '  ' + b).width > W - 2 * pinggir) { y += tinggi; tulis(a, pinggir, 'left', tebal, y); y += tinggi; }
    else { y += tinggi; tulis(a, pinggir, 'left', tebal, y); }
    tulis(b, W - pinggir, 'right', tebal, y);
  };
  const garis = () => {
    y += 16;
    const p = y;
    ops.push(g => { g.setLineDash([6, 4]); g.beginPath(); g.moveTo(pinggir, p); g.lineTo(W - pinggir, p); g.stroke(); });
  };

  // Logo
  const ukuranLogo = 90;
  if (logoSiap?.width) {
    const s = Math.min(ukuranLogo / logoSiap.width, ukuranLogo / logoSiap.height);
    const w = logoSiap.width * s, h = logoSiap.height * s, atas = y;
    ops.push(g => g.drawImage(logoSiap, (W - w) / 2, atas, w, h));
    y += h;
  }

  // Kepala struk
  tengah(db.toko.nama, true); tengah(db.toko.alamat); tengah('Telp: ' + db.toko.telp);
  garis();
  kiri('No   : ' + t.no);
  kiri('Waktu: ' + new Date(t.waktu).toLocaleString('id-ID'));
  kiri('Kasir: ' + t.kasir);
  garis();

  // Daftar barang
  t.items.forEach(i => {
    kiri(`${i.nama} (${i.merek})`);
    duaSisi(`  ${i.qty} x ${i.harga.toLocaleString('id-ID')}`, i.subtotal.toLocaleString('id-ID'));
  });
  garis();

  // Ringkasan pembayaran
  duaSisi('Subtotal', rp(t.subtotal));
  if (t.diskon) duaSisi('Diskon', '-' + rp(t.diskon));
  duaSisi('TOTAL', rp(t.total), true);
  duaSisi('Diterima', rp(t.bayar));
  duaSisi('Kembalian', rp(t.kembali));
  duaSisi('Metode', t.metode);
  garis();
  y += 6;
  tengah('Terima Kasih Telah Berbelanja', true);
  if (db.toko.catatan) tengah(db.toko.catatan);
  y += 26;

  // Gambar semua operasi ke canvas (resolusi 2x agar tajam)
  c.width = W * SKALA;
  c.height = y * SKALA;
  const g = c.getContext('2d');
  g.scale(SKALA, SKALA);
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, y);
  g.fillStyle = g.strokeStyle = '#000';
  ops.forEach(f => f(g));
  return c;
}

const gambarStruk = t => canvasStruk(t).toDataURL('image/jpeg', 0.95);

function unduhStruk(t) {
  canvasStruk(t).toBlob(b => unduh(b, t.no + '.jpg'), 'image/jpeg', 0.95);
}

function cetakStruk(t) {
  const mm = db.toko.lebar === '80' ? 80 : 58;
  const c = canvasStruk(t);
  const tinggi = Math.ceil((c.height / c.width) * (mm - 4)) + 6;
  document.getElementById('ukuranCetak').textContent =
    `@page { size: ${mm}mm ${tinggi}mm; margin: 0 } @media print { #cetak { width: ${mm - 4}mm; margin: 0 auto } }`;
  const img = new Image();
  img.onload = () => window.print();
  img.src = c.toDataURL('image/png');
  document.getElementById('cetak').replaceChildren(img);
}
