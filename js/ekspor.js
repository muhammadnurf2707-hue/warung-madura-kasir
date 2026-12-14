// ===== EKSPOR PDF, XLSX, CSV (tanpa library, bisa offline) =====
function unduh(blob, nama) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nama;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// ----- PDF (A4, huruf Courier agar kolom rapi) -----
function buatPDF(judul, bagian) {
  const LEBAR = 95;
  const baris = [[judul, true], ['Dibuat: ' + new Date().toLocaleString('id-ID'), false]];
  for (const s of bagian) {
    baris.push(['', false], [s.judul.toUpperCase(), true], ['-'.repeat(LEBAR), false]);
    const angka = s.kepala.map((_, i) => s.baris.length > 0 && s.baris.every(b => typeof b[i] === 'number'));
    const isi = [s.kepala, ...s.baris].map(b => b.map(v => typeof v === 'number' ? v.toLocaleString('id-ID') : String(v)));
    const w = s.kepala.map((_, i) => Math.max(...isi.map(b => b[i].length)));
    while (jumlah(w, x => x) + 2 * (w.length - 1) > LEBAR) w[w.indexOf(Math.max(...w))]--;
    isi.forEach((b, n) => baris.push([
      b.map((v, i) => angka[i] ? v.slice(0, w[i]).padStart(w[i]) : v.slice(0, w[i]).padEnd(w[i])).join('  '),
      n === 0,
    ]));
    if (!s.baris.length) baris.push(['(tidak ada data)', false]);
  }

  const PER = 62, halaman = [];
  for (let i = 0; i < baris.length; i += PER) halaman.push(baris.slice(i, i + PER));

  // Hanya karakter ASCII yang aman untuk font Courier bawaan PDF
  const aman = s => s.replace(/[\u00a0\u202f]/g, ' ').replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&');

  const obj = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold >>',
  ];
  const kids = [];
  halaman.forEach((h, n) => {
    const isi = h.map(([t, tebal], i) => `BT /F${tebal ? 2 : 1} 9 Tf 40 ${800 - i * 12} Td (${aman(t)}) Tj ET`).join('\n')
      + `\nBT /F1 8 Tf 500 25 Td (Hal ${n + 1}/${halaman.length}) Tj ET`;
    const id = obj.length + 1;
    kids.push(id + ' 0 R');
    obj.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${id + 1} 0 R >>`,
      `<< /Length ${isi.length} >>\nstream\n${isi}\nendstream`,
    );
  });
  obj[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;

  let pdf = '%PDF-1.4\n';
  const posisi = obj.map((o, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; return p; });
  const xref = pdf.length;
  pdf += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n`
    + posisi.map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('')
    + `trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

// ----- ZIP tanpa kompresi (untuk XLSX) -----
function zip(berkas) {
  const tabel = Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc = d => { let c = ~0; for (const b of d) c = tabel[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const u16 = n => [n & 255, (n >> 8) & 255];
  const u32 = n => [...u16(n & 0xffff), ...u16(n >>> 16)];
  const enc = new TextEncoder(), isi = [], pusat = [];
  let offset = 0;
  for (const [nama, teks] of berkas) {
    const n = enc.encode(nama), d = enc.encode(teks);
    const umum = [...u16(20), ...u16(0x800), ...u16(0), ...u16(0), ...u16(33), ...u32(crc(d)), ...u32(d.length), ...u32(d.length), ...u16(n.length), ...u16(0)];
    const lokal = new Uint8Array([...u32(0x04034b50), ...umum]);
    isi.push(lokal, n, d);
    pusat.push(new Uint8Array([...u32(0x02014b50), ...u16(20), ...umum, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), n);
    offset += lokal.length + n.length + d.length;
  }
  const ukuran = jumlah(pusat, p => p.length);
  const akhir = new Uint8Array([...u32(0x06054b50), ...u32(0), ...u16(berkas.length), ...u16(berkas.length), ...u32(ukuran), ...u32(offset), ...u16(0)]);
  return new Blob([...isi, ...pusat, akhir], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

// ----- XLSX -----
function buatXLSX(bagian) {
  const x = s => String(s)
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const kolom = i => String.fromCharCode(65 + i);
  const sheet = s => {
    const semua = [s.kepala, ...s.baris];
    return `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>${s.kepala.map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${i === 0 && s.kepala.length === 2 ? 45 : 22}" customWidth="1"/>`).join('')}</cols><sheetData>${semua.map((b, r) => `<row r="${r + 1}">${b.map((v, i) => typeof v === 'number'
      ? `<c r="${kolom(i)}${r + 1}" s="1"><v>${v}</v></c>`
      : `<c r="${kolom(i)}${r + 1}" t="inlineStr"${r ? '' : ' s="2"'}><is><t>${x(v)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  };
  const NS = 'http://schemas.openxmlformats.org';
  const nama = bagian.map(s => s.nama);
  return zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${nama.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${nama.map((n, i) => `<sheet name="${x(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="${NS}/package/2006/relationships">${nama.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${nama.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${NS}/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="3"><xf/><xf numFmtId="3" applyNumberFormat="1"/><xf fontId="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...bagian.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sheet(s)]),
  ]);
}

// ----- CSV data transaksi -----
function buatCSV(r) {
  const sel = v => {
    let s = String(v ?? '');
    // Awalan = + - @ diberi tanda petik agar tidak dibaca sebagai rumus Excel
    if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s;
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const baris = [['Tanggal', 'Jenis', 'Nomor', 'Keterangan', 'Metode', 'Akun', 'Debit', 'Kredit']];
  r.jurnal.forEach(j => j.baris.forEach(([akun, v]) => {
    if (v) baris.push([j.tgl, j.jenis, j.no || 'J-' + j.id, j.ket, j.metode || '', akun, v > 0 ? Math.round(v) : 0, v < 0 ? Math.round(-v) : 0]);
  }));
  // \ufeff = BOM agar Excel membaca huruf UTF-8 dengan benar
  return new Blob(['\ufeff' + baris.map(b => b.map(sel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
