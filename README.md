# Warung Madura POS

Aplikasi kasir dan laporan keuangan untuk warung. Berjalan 100% di browser,
tanpa server dan tanpa instalasi library. Data disimpan di localStorage browser.

## Cara menjalankan

**Cara paling mudah:** klik dua kali `index.html`.

**Lewat VS Code (disarankan):**
1. Buka folder ini di VS Code (File > Open Folder).
2. Pasang ekstensi **Live Server** (VS Code akan menawarkannya otomatis).
3. Klik kanan `index.html` > **Open with Live Server**, atau klik tombol **Go Live** di pojok kanan bawah.

**Opsional (butuh Node.js dan internet):**
```
npm run dev
```
Lalu buka alamat yang muncul di terminal (biasanya http://localhost:3000).

## Struktur folder

```
warung-madura-kasir/
├── index.html        Kerangka halaman, memuat CSS dan JS
├── css/
│   └── style.css     Seluruh gaya tampilan
├── js/
│   ├── data.js       Data, penyimpanan, jurnal akuntansi, perhitungan laporan
│   ├── struk.js      Pembuatan struk (lihat, cetak, JPG)
│   ├── ekspor.js     Ekspor PDF, Excel (.xlsx), dan CSV
│   ├── tampilan.js   Tampilan tiap halaman (dashboard, kasir, dst.)
│   └── app.js        Pengendali: klik, form, event, dan render
└── .vscode/          Pengaturan VS Code
```

Urutan pemuatan skrip di `index.html` penting: data > struk > ekspor > tampilan > app.

## Menu

Dashboard, Kasir, Barang, Pembelian, Pengeluaran, Modal & Kas,
Laporan Keuangan, Laporan Bulanan, Riwayat, Pengaturan.

## Catatan

- Data hanya ada di browser yang dipakai. Lakukan **Backup** rutin di menu Pengaturan.
- Mengosongkan data browser (clear site data) akan menghapus semua data.
- "Reset ke data contoh" menghapus semua data dan mengisi ulang barang contoh.
