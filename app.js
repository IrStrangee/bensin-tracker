/* =========================================================
   Bensin Kantor — tracker biaya Pertalite perjalanan ke kantor
   Semua data disimpan di localStorage (memori browser di HP).

   Rumus:
     jarak (km)  = odometer pulang - odometer berangkat
     liter       = jarak ÷ km/l (dari layar trip motor)
     biaya (Rp)  = liter × harga per liter
   ========================================================= */

const KUNCI_DATA = 'bensin-kantor:catatan';
const KUNCI_ATUR = 'bensin-kantor:pengaturan';
const HARGA_AWAL = 10000; // Pertalite Rp10.000/liter
const INTERVAL_OLI_AWAL = 2000; // ganti oli tiap 2.000 km

/* ---------- Simpan & baca data ---------- */

function bacaCatatan() {
  try { return JSON.parse(localStorage.getItem(KUNCI_DATA)) || []; }
  catch { return []; }
}
function simpanCatatan(daftar) {
  daftar.sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  localStorage.setItem(KUNCI_DATA, JSON.stringify(daftar));
}
function bacaPengaturan() {
  const awal = { harga: HARGA_AWAL, intervalOli: INTERVAL_OLI_AWAL, odoOli: null };
  try { return { ...awal, ...JSON.parse(localStorage.getItem(KUNCI_ATUR)) }; }
  catch { return awal; }
}
function simpanPengaturan(atur) {
  localStorage.setItem(KUNCI_ATUR, JSON.stringify(atur));
}

/* ---------- Alat bantu ---------- */

// Tanggal lokal "YYYY-MM-DD" (bukan UTC, supaya tidak geser hari)
function tanggalLokal(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const h = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${h}`;
}
function keDate(teks) {           // "2026-12-04" -> Date jam 00:00 lokal
  const [y, m, d] = teks.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const fmtRupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const fmtAngka1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const fmtAngka2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const liter = (n) => `${fmtAngka2.format(n)} liter`;
const rupiah = (n) => fmtRupiah.format(Math.round(n));
const km = (n) => `${fmtAngka1.format(n)} km`;
const namaHariPanjang = (t) => keDate(t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const namaHariPendek = (t) => keDate(t).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });
const namaBulan = (y, m) => new Date(y, m, 1).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });

// Hitung jarak, liter, biaya dari satu catatan. null kalau belum lengkap.
function hitung(c) {
  if (c.odoSore == null || !c.kml) return null;
  const jarak = c.odoSore - c.odoPagi;
  const liter = jarak / c.kml;
  return { jarak, liter, biaya: liter * c.harga };
}

function buatId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Escape teks supaya aman dimasukkan ke HTML
function aman(teks) {
  return String(teks ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

// Ringkasan beberapa catatan (hanya yang sudah lengkap)
function ringkas(daftar) {
  let biaya = 0, jarak = 0, hari = 0;
  for (const c of daftar) {
    const h = hitung(c);
    if (!h) continue;
    biaya += h.biaya; jarak += h.jarak; hari++;
  }
  return { biaya, jarak, hari, rata: hari ? biaya / hari : 0 };
}

/* ---------- Navigasi tab ---------- */

document.querySelectorAll('.tab-bar button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-bar button').forEach((b) => b.classList.toggle('aktif', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('aktif', t.id === btn.dataset.tab));
    sembunyikanTooltip();
    window.scrollTo(0, 0);
    tampilkanSemua();
  });
});

/* =========================================================
   TAB 1: HARI INI
   ========================================================= */

function tampilkanHariIni() {
  const hariIni = tanggalLokal();
  const daftar = bacaCatatan();
  const catatan = daftar.find((c) => c.tanggal === hariIni);
  const atur = bacaPengaturan();

  document.getElementById('tanggal-hari-ini').textContent = namaHariPanjang(hariIni);

  // --- Kartu biaya hari ini ---
  const h = catatan && hitung(catatan);
  document.getElementById('biaya-hari-ini').textContent = h ? rupiah(h.biaya) : '–';
  document.getElementById('detail-hari-ini').textContent = h
    ? `${km(h.jarak)} · ${liter(h.liter)} · ${fmtAngka1.format(catatan.kml)} km/l`
    : catatan ? 'Menunggu odometer pulang' : 'Belum ada catatan hari ini';

  // --- Form sesuai kondisi ---
  const wadah = document.getElementById('form-hari-ini');

  if (!catatan) {
    // PAGI: belum berangkat. Saran odometer = odometer pulang terakhir.
    const terakhir = [...daftar].reverse().find((c) => c.odoSore != null);
    const saran = terakhir ? terakhir.odoSore : '';
    wadah.innerHTML = `
      <h3 class="form-judul">🌅 Berangkat</h3>
      <label class="field">
        <span>Odometer saat berangkat (km)</span>
        <input type="number" inputmode="decimal" step="0.1" id="in-pagi" value="${aman(saran)}" placeholder="contoh: 12345">
      </label>
      ${terakhir ? `<p class="sub">Terisi otomatis dari odometer pulang terakhir. Ubah kalau beda.</p>` : ''}
      <p class="pesan-error" id="err-pagi"></p>
      <button class="tombol" id="btn-pagi">Simpan berangkat</button>`;

    document.getElementById('btn-pagi').onclick = () => {
      const pagi = parseFloat(document.getElementById('in-pagi').value);
      if (!(pagi >= 0)) return (document.getElementById('err-pagi').textContent = 'Isi angka odometer dulu.');
      daftar.push({ id: buatId(), tanggal: hariIni, odoPagi: pagi, odoSore: null, kml: null, harga: atur.harga, catatan: '' });
      simpanCatatan(daftar);
      tampilkanSemua();
    };
  } else if (!h) {
    // SORE: sudah berangkat, belum pulang.
    wadah.innerHTML = `
      <h3 class="form-judul">🌇 Pulang</h3>
      <p class="sub" style="margin:0 0 12px">Berangkat di odometer <b>${fmtAngka1.format(catatan.odoPagi)}</b> km</p>
      <label class="field">
        <span>Odometer saat sampai rumah (km)</span>
        <input type="number" inputmode="decimal" step="0.1" id="in-sore" placeholder="contoh: ${aman(Math.round(catatan.odoPagi + 30))}">
      </label>
      <label class="field">
        <span>Konsumsi di layar trip (km/l)</span>
        <input type="number" inputmode="decimal" step="0.1" id="in-kml" placeholder="contoh: 45">
      </label>
      <p class="pesan-error" id="err-sore"></p>
      <button class="tombol" id="btn-sore">Simpan pulang</button>
      <button class="tombol sekunder" id="btn-edit-hari-ini">Ubah odometer berangkat</button>`;

    document.getElementById('btn-sore').onclick = () => {
      const sore = parseFloat(document.getElementById('in-sore').value);
      const kml = parseFloat(document.getElementById('in-kml').value);
      const err = cekAngka(catatan.odoPagi, sore, kml);
      if (err) return (document.getElementById('err-sore').textContent = err);
      catatan.odoSore = sore;
      catatan.kml = kml;
      simpanCatatan(daftar);
      tampilkanSemua();
    };
    document.getElementById('btn-edit-hari-ini').onclick = () => bukaEdit(catatan.id);
  } else {
    // SELESAI
    wadah.innerHTML = `
      <p class="sukses" style="margin:0">✓ Catatan hari ini lengkap</p>
      <p class="sub">Odometer ${fmtAngka1.format(catatan.odoPagi)} → ${fmtAngka1.format(catatan.odoSore)} km · harga ${rupiah(catatan.harga)}/liter</p>
      <button class="tombol sekunder" id="btn-edit-hari-ini">Edit catatan hari ini</button>`;
    document.getElementById('btn-edit-hari-ini').onclick = () => bukaEdit(catatan.id);
  }

  // --- Ringkasan bulan ini ---
  const awalBulan = hariIni.slice(0, 7); // "2026-12"
  const r = ringkas(daftar.filter((c) => c.tanggal.startsWith(awalBulan)));
  document.getElementById('bulan-biaya').textContent = rupiah(r.biaya);
  document.getElementById('bulan-km').textContent = km(r.jarak);
  document.getElementById('bulan-hari').textContent = `${r.hari} hari`;
  document.getElementById('bulan-rata').textContent = r.hari ? rupiah(r.rata) : '–';
}

// Validasi angka. Mengembalikan pesan error, atau '' kalau aman.
function cekAngka(pagi, sore, kml) {
  if (!(sore >= 0)) return 'Isi odometer pulang dulu.';
  if (sore <= pagi) return 'Odometer pulang harus lebih besar dari odometer berangkat.';
  if (sore - pagi > 500) return 'Jaraknya lebih dari 500 km. Coba cek lagi angkanya.';
  if (!(kml > 0)) return 'Isi km/l dari layar trip motor.';
  if (kml > 150) return 'km/l terlalu besar. Coba cek lagi angkanya.';
  return '';
}

/* =========================================================
   TAB 2: GRAFIK (batang biaya per hari dalam satu bulan)
   ========================================================= */

let bulanGrafik = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();

document.getElementById('bulan-sebelum').onclick = () => geserBulan(-1);
document.getElementById('bulan-sesudah').onclick = () => geserBulan(1);
function geserBulan(arah) {
  const d = new Date(bulanGrafik.y, bulanGrafik.m + arah, 1);
  bulanGrafik = { y: d.getFullYear(), m: d.getMonth() };
  sembunyikanTooltip();
  tampilkanGrafik();
}

function tampilkanGrafik() {
  const { y, m } = bulanGrafik;
  const sekarang = new Date();
  document.getElementById('label-bulan').textContent = namaBulan(y, m);
  document.getElementById('bulan-sesudah').disabled = y > sekarang.getFullYear() || (y === sekarang.getFullYear() && m >= sekarang.getMonth());

  const awalan = `${y}-${String(m + 1).padStart(2, '0')}`;
  const isiBulan = bacaCatatan().filter((c) => c.tanggal.startsWith(awalan));
  const r = ringkas(isiBulan);
  document.getElementById('grafik-total').textContent = rupiah(r.biaya);
  document.getElementById('grafik-sub').textContent = r.hari
    ? `${r.hari} hari ngantor · ${km(r.jarak)} · rata-rata ${rupiah(r.rata)}/hari`
    : '';

  const wadah = document.getElementById('grafik');
  if (!r.hari) {
    wadah.innerHTML = `<p class="grafik-kosong">Belum ada data lengkap di bulan ini.</p>`;
    return;
  }

  // Data per tanggal 1..akhir bulan
  const jumlahHari = new Date(y, m + 1, 0).getDate();
  const perHari = [];
  for (let d = 1; d <= jumlahHari; d++) {
    const tgl = `${awalan}-${String(d).padStart(2, '0')}`;
    const c = isiBulan.find((x) => x.tanggal === tgl);
    perHari.push({ d, tgl, c, h: c ? hitung(c) : null });
  }

  // Ukuran SVG (koordinat internal, diskalakan otomatis oleh CSS)
  const W = 340, H = 200, kiri = 40, bawah = 22, atas = 8;
  const lebarPlot = W - kiri - 4, tinggiPlot = H - bawah - atas;
  const maks = Math.max(...perHari.map((p) => p.h?.biaya || 0));
  const langkah = skalaRapi(maks);
  const puncak = langkah * Math.ceil(maks / langkah);
  const slot = lebarPlot / jumlahHari;
  const lebarBatang = Math.max(2, slot - 2); // jarak 2px antar batang
  const yDari = (v) => atas + tinggiPlot - (v / puncak) * tinggiPlot;

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik biaya bensin per hari, ${namaBulan(y, m)}">`;

  // Garis bantu horizontal + label rupiah (ribuan)
  for (let v = 0; v <= puncak + 0.001; v += langkah) {
    const yy = yDari(v);
    svg += `<line class="grid" x1="${kiri}" x2="${W - 4}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text class="teks-sumbu" x="${kiri - 6}" y="${yy + 3}" text-anchor="end">${v >= 1000 ? fmtAngka1.format(v / 1000) + 'rb' : v}</text>`;
  }

  // Batang: ujung atas membulat 4px, bawah rata di garis dasar
  perHari.forEach((p, i) => {
    const x = kiri + i * slot + (slot - lebarBatang) / 2;
    if (p.h && p.h.biaya > 0) {
      const yy = yDari(p.h.biaya);
      const t = atas + tinggiPlot - yy;
      const r = Math.min(4, lebarBatang / 2, t);
      svg += `<path class="batang" data-i="${i}" d="M${x},${atas + tinggiPlot} V${yy + r} Q${x},${yy} ${x + r},${yy} H${x + lebarBatang - r} Q${x + lebarBatang},${yy} ${x + lebarBatang},${yy + r} V${atas + tinggiPlot} Z"/>`;
    }
    // Label tanggal tiap 5 hari
    if (p.d === 1 || p.d % 5 === 0) {
      svg += `<text class="teks-sumbu" x="${kiri + i * slot + slot / 2}" y="${H - 6}" text-anchor="middle">${p.d}</text>`;
    }
  });

  // Area sentuh selebar satu slot penuh (lebih mudah diketuk daripada batangnya)
  perHari.forEach((p, i) => {
    if (p.h) svg += `<rect class="area-sentuh" data-i="${i}" x="${kiri + i * slot}" y="${atas}" width="${slot}" height="${tinggiPlot}"/>`;
  });
  svg += `</svg>`;
  wadah.innerHTML = svg;

  // Ketuk / arahkan kursor -> tampilkan tooltip
  wadah.querySelectorAll('.area-sentuh').forEach((el) => {
    const tampil = () => {
      const p = perHari[+el.dataset.i];
      wadah.querySelectorAll('.batang').forEach((b) => b.classList.toggle('dipilih', b.dataset.i === el.dataset.i));
      const kotak = el.getBoundingClientRect();
      const batang = wadah.querySelector(`.batang[data-i="${el.dataset.i}"]`);
      const atasBatang = batang ? batang.getBoundingClientRect().top : kotak.bottom;
      tampilkanTooltip(
        kotak.left + kotak.width / 2,
        atasBatang - 8,
        `${aman(namaHariPendek(p.tgl))}<br><b>${rupiah(p.h.biaya)}</b><br>${km(p.h.jarak)} · ${fmtAngka1.format(p.c.kml)} km/l`
      );
    };
    el.addEventListener('click', tampil);
    el.addEventListener('mouseenter', tampil);
  });
}

// Pilih jarak garis bantu yang "rapi": 1000, 2000, 2500, 5000, 10000, ...
function skalaRapi(maks) {
  const kasar = maks / 4 || 1;
  const pangkat = Math.pow(10, Math.floor(Math.log10(kasar)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * pangkat >= kasar) return k * pangkat;
  return 10 * pangkat;
}

const tooltip = document.getElementById('tooltip');
function tampilkanTooltip(x, y, html) {
  tooltip.innerHTML = html;
  tooltip.hidden = false;
  // Jaga supaya tooltip tidak keluar layar
  const lebar = tooltip.offsetWidth;
  const xAman = Math.min(Math.max(x, lebar / 2 + 8), window.innerWidth - lebar / 2 - 8);
  tooltip.style.left = `${xAman}px`;
  tooltip.style.top = `${Math.max(y, tooltip.offsetHeight + 8)}px`;
}
function sembunyikanTooltip() {
  tooltip.hidden = true;
  document.querySelectorAll('.batang.dipilih').forEach((b) => b.classList.remove('dipilih'));
}
document.addEventListener('click', (e) => { if (!e.target.closest('.area-sentuh')) sembunyikanTooltip(); });
window.addEventListener('scroll', sembunyikanTooltip, { passive: true });

/* =========================================================
   TAB 3: RIWAYAT
   ========================================================= */

function tampilkanRiwayat() {
  const daftar = bacaCatatan().slice().reverse(); // terbaru di atas
  const wadah = document.getElementById('daftar-riwayat');
  if (!daftar.length) {
    wadah.innerHTML = `<div class="kartu"><p class="sub" style="margin:0">Belum ada catatan. Mulai dari tab <b>Hari Ini</b>, atau ketuk <b>+ Tambah</b> untuk mengisi hari yang lalu.</p></div>`;
    return;
  }

  // Kelompokkan per bulan
  const grup = new Map();
  for (const c of daftar) {
    const k = c.tanggal.slice(0, 7);
    if (!grup.has(k)) grup.set(k, []);
    grup.get(k).push(c);
  }

  let html = '';
  for (const [k, isi] of grup) {
    const [y, m] = k.split('-').map(Number);
    html += `<div class="grup-bulan"><span>${namaBulan(y, m - 1)}</span><span>${rupiah(ringkas(isi).biaya)}</span></div><div class="daftar">`;
    for (const c of isi) {
      const h = hitung(c);
      html += `
        <button class="item" data-id="${aman(c.id)}">
          <span class="kiri">${aman(namaHariPendek(c.tanggal))}
            <small>${h ? `${km(h.jarak)} · ${fmtAngka1.format(c.kml)} km/l` : 'Belum diisi odometer pulang'}${c.catatan ? ' · ' + aman(c.catatan) : ''}</small>
          </span>
          <span class="kanan">${h ? rupiah(h.biaya) : '<span class="belum">–</span>'}
            ${h ? `<small>${fmtAngka2.format(h.liter)} L</small>` : ''}
          </span>
        </button>`;
    }
    html += `</div>`;
  }
  wadah.innerHTML = html;
  wadah.querySelectorAll('.item').forEach((el) => (el.onclick = () => bukaEdit(el.dataset.id)));
}

/* ---------- Dialog tambah / edit ---------- */

const dialog = document.getElementById('dialog-edit');
const $ = (id) => document.getElementById(id);
let idDiedit = null; // null = tambah baru

$('tombol-tambah').onclick = () => bukaEdit(null);

function bukaEdit(id) {
  const c = id ? bacaCatatan().find((x) => x.id === id) : null;
  idDiedit = c ? c.id : null;
  $('judul-dialog').textContent = c ? 'Edit catatan' : 'Tambah catatan';
  $('edit-tanggal').value = c ? c.tanggal : tanggalLokal();
  $('edit-tanggal').max = tanggalLokal();
  $('edit-pagi').value = c ? c.odoPagi : '';
  $('edit-sore').value = c?.odoSore ?? '';
  $('edit-kml').value = c?.kml ?? '';
  $('edit-harga').value = c ? c.harga : bacaPengaturan().harga;
  $('edit-catatan').value = c?.catatan ?? '';
  $('edit-hapus').hidden = !c;
  $('edit-error').textContent = '';
  dialog.showModal();
}

$('edit-batal').onclick = () => dialog.close();

$('edit-hapus').onclick = () => {
  if (!confirm('Hapus catatan ini?')) return;
  simpanCatatan(bacaCatatan().filter((x) => x.id !== idDiedit));
  dialog.close();
  tampilkanSemua();
};

$('form-edit').addEventListener('submit', (e) => {
  e.preventDefault();
  const tanggal = $('edit-tanggal').value;
  const pagi = parseFloat($('edit-pagi').value);
  const soreTeks = $('edit-sore').value.trim();
  const kmlTeks = $('edit-kml').value.trim();
  const harga = parseFloat($('edit-harga').value);
  const tulisError = (t) => ($('edit-error').textContent = t);

  if (!tanggal) return tulisError('Pilih tanggal.');
  if (tanggal > tanggalLokal()) return tulisError('Tanggal tidak boleh di masa depan.');
  if (!(pagi >= 0)) return tulisError('Isi odometer berangkat.');
  if (!(harga > 0)) return tulisError('Isi harga per liter.');

  // Odometer pulang & km/l boleh kosong dua-duanya (belum pulang), tapi tidak salah satu
  let sore = null, kml = null;
  if (soreTeks || kmlTeks) {
    sore = parseFloat(soreTeks);
    kml = parseFloat(kmlTeks);
    const err = cekAngka(pagi, sore, kml);
    if (err) return tulisError(err);
  }

  const daftar = bacaCatatan();
  if (daftar.some((x) => x.tanggal === tanggal && x.id !== idDiedit)) {
    return tulisError('Tanggal ini sudah punya catatan. Edit catatan yang itu saja.');
  }

  const data = { tanggal, odoPagi: pagi, odoSore: sore, kml, harga, catatan: $('edit-catatan').value.trim() };
  if (idDiedit) Object.assign(daftar.find((x) => x.id === idDiedit), data);
  else daftar.push({ id: buatId(), ...data });
  simpanCatatan(daftar);
  dialog.close();
  tampilkanSemua();
});

/* =========================================================
   TAB 4: PENGATURAN
   ========================================================= */

function tampilkanPengaturan() {
  const atur = bacaPengaturan();
  $('input-harga').value = atur.harga;
  $('input-interval-oli').value = atur.intervalOli;
  $('input-odo-oli').value = atur.odoOli ?? '';
}

$('simpan-harga').onclick = () => {
  const harga = parseFloat($('input-harga').value);
  if (!(harga > 0)) return alert('Harga harus lebih dari 0.');
  simpanPengaturan({ ...bacaPengaturan(), harga });
  alert(`Harga disimpan: ${rupiah(harga)}/liter`);
};

// Ekspor cadangan: di iPhone akan muncul menu Share (bisa simpan ke Files / kirim ke WhatsApp)
$('tombol-ekspor').onclick = async () => {
  const isi = JSON.stringify({ versi: 1, dibuat: new Date().toISOString(), pengaturan: bacaPengaturan(), catatan: bacaCatatan() }, null, 2);
  const namaFile = `cadangan-bensin-${tanggalLokal()}.json`;
  const file = new File([isi], namaFile, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: namaFile }); } catch { /* dibatalkan */ }
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = namaFile;
  a.click();
  URL.revokeObjectURL(a.href);
};

$('input-impor').onchange = async (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.catatan)) throw new Error();
    if (!confirm(`Pulihkan ${data.catatan.length} catatan? Data di HP ini akan diganti.`)) return;
    simpanCatatan(data.catatan);
    if (data.pengaturan) simpanPengaturan(data.pengaturan);
    tampilkanSemua();
    alert('Data berhasil dipulihkan.');
  } catch {
    alert('File tidak bisa dibaca. Pastikan itu file cadangan dari aplikasi ini.');
  }
};

/* =========================================================
   PENGINGAT GANTI OLI
   Perkiraan dibuat dari selisih odometer 30 hari terakhir:
     km per hari  = (odometer terbaru − odometer awal) ÷ jumlah hari
     sisa km      = (odometer oli terakhir + interval) − odometer terbaru
     hari lagi    = sisa km ÷ km per hari
   ========================================================= */

const HARI_PERINGATAN = 3; // pengingat muncul kalau tinggal <= 3 hari

// Odometer terbesar yang pernah dicatat
function odometerTerbaru(daftar) {
  let maks = null;
  for (const c of daftar) {
    for (const v of [c.odoPagi, c.odoSore]) if (v != null && (maks == null || v > maks)) maks = v;
  }
  return maks;
}

// Rata-rata km per hari kalender (akhir pekan ikut dihitung) dari 30 hari terakhir.
// null kalau datanya belum cukup (minimal 2 catatan yang berjarak >= 3 hari).
function kmPerHariKalender(daftar) {
  const batas = new Date(); batas.setDate(batas.getDate() - 30);
  let isi = daftar.filter((c) => keDate(c.tanggal) >= batas);
  if (isi.length < 2) isi = daftar; // data 30 hari kurang: pakai semua data
  if (isi.length < 2) return null;
  const awal = isi[0], akhir = isi[isi.length - 1];
  const hari = Math.round((keDate(akhir.tanggal) - keDate(awal.tanggal)) / 86400000) + 1;
  const jarak = odometerTerbaru(isi) - awal.odoPagi;
  if (hari < 3 || jarak <= 0) return null;
  return jarak / hari;
}

// Hitung status oli. null kalau odometer oli terakhir belum diisi.
function statusOli() {
  const atur = bacaPengaturan();
  if (atur.odoOli == null) return null;
  const daftar = bacaCatatan();
  const odoNow = odometerTerbaru(daftar) ?? atur.odoOli;
  const target = atur.odoOli + atur.intervalOli;
  const sisa = target - odoNow;
  const laju = kmPerHariKalender(daftar);
  const hariLagi = laju ? sisa / laju : null;
  let tanggal = null;
  if (hariLagi != null && sisa > 0) {
    tanggal = new Date();
    tanggal.setDate(tanggal.getDate() + Math.ceil(hariLagi));
  }
  const level = sisa <= 0 ? 'lewat' : hariLagi != null && hariLagi <= HARI_PERINGATAN ? 'segera' : 'aman';
  return { atur, odoNow, target, sisa, laju, hariLagi, tanggal, level, terpakai: odoNow - atur.odoOli };
}

function tampilkanOli() {
  const atas = document.getElementById('oli-atas');
  const bawah = document.getElementById('oli-bawah');
  atas.innerHTML = bawah.innerHTML = '';
  const s = statusOli();

  if (!s) {
    bawah.innerHTML = `
      <div class="kartu oli">
        <p class="form-judul" style="margin:0">🛢️ Pengingat ganti oli</p>
        <p class="sub">Belum diatur. Isi odometer saat terakhir ganti oli supaya aplikasi bisa memperkirakan jadwal berikutnya.</p>
        <button class="tombol sekunder" id="btn-ke-atur-oli">Atur sekarang</button>
      </div>`;
    document.getElementById('btn-ke-atur-oli').onclick = () => {
      document.querySelector('.tab-bar [data-tab="tab-atur"]').click();
      document.getElementById('input-odo-oli').focus();
    };
    return;
  }

  const persen = Math.min(100, Math.max(0, (s.terpakai / s.atur.intervalOli) * 100));
  const tglTeks = s.tanggal ? s.tanggal.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) : null;
  let judul, kalimat;
  if (s.level === 'lewat') {
    judul = '⚠️ Sudah waktunya ganti oli!';
    kalimat = `Sudah lewat <b>${km(-s.sisa)}</b> dari jadwal (${km(s.target)}).`;
  } else if (s.level === 'segera') {
    judul = '🛢️ Segera ganti oli';
    kalimat = `Sisa <b>${km(s.sisa)}</b>. Diperkirakan tercapai ${Math.ceil(s.hariLagi) <= 1 ? '<b>besok</b>' : `dalam <b>${Math.ceil(s.hariLagi)} hari</b>`} (${tglTeks}).`;
  } else {
    judul = '🛢️ Oli';
    kalimat = s.tanggal
      ? `Sisa <b>${km(s.sisa)}</b> lagi, perkiraan ganti oli <b>${tglTeks}</b>.`
      : `Sisa <b>${km(s.sisa)}</b> lagi. Perkiraan tanggal muncul setelah ada catatan minimal 3 hari.`;
  }

  const html = `
    <div class="kartu oli ${s.level}">
      <p class="form-judul" style="margin:0">${judul}</p>
      <p class="sub">${kalimat}</p>
      <div class="bar-oli" role="progressbar" aria-valuenow="${Math.round(persen)}" aria-valuemin="0" aria-valuemax="100"><span style="width:${persen}%"></span></div>
      <p class="sub kecil">${km(Math.max(0, s.terpakai))} dari ${km(s.atur.intervalOli)} sejak ganti oli di odometer ${fmtAngka1.format(s.atur.odoOli)}${s.laju ? ` · rata-rata ${fmtAngka1.format(s.laju)} km/hari` : ''}</p>
      ${s.tanggal ? `<button class="tombol sekunder" id="btn-kalender-oli">📅 Tambah ke Kalender</button>` : ''}
      <button class="tombol ${s.level === 'aman' ? 'sekunder' : ''}" id="btn-sudah-oli">Sudah ganti oli</button>
    </div>`;
  (s.level === 'aman' ? bawah : atas).innerHTML = html;

  document.getElementById('btn-sudah-oli').onclick = () => sudahGantiOli(s.odoNow);
  const btnKal = document.getElementById('btn-kalender-oli');
  if (btnKal) btnKal.onclick = () => unduhKalenderOli(s);
}

function sudahGantiOli(odoSaran) {
  const jawab = prompt('Ganti oli di odometer berapa (km)?', odoSaran ?? '');
  if (jawab == null) return; // dibatalkan
  const odo = parseFloat(String(jawab).replace(',', '.'));
  if (!(odo >= 0)) return alert('Angka odometer tidak valid.');
  simpanPengaturan({ ...bacaPengaturan(), odoOli: odo, tglOli: tanggalLokal() });
  tampilkanSemua();
  alert(`Tersimpan. Ganti oli berikutnya di odometer ${fmtAngka1.format(odo + bacaPengaturan().intervalOli)} km.`);
}

// Buat file .ics (format kalender) supaya bisa ditambahkan ke Kalender iPhone.
// Acaranya sepanjang hari di tanggal perkiraan, dengan alarm 3 hari sebelumnya (jam 07.00) dan di hari H (jam 07.00).
function unduhKalenderOli(s) {
  const tgl = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const besok = new Date(s.tanggal); besok.setDate(besok.getDate() + 1);
  const sekarang = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bensin Kantor//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:oli-${s.target}@bensin-kantor`,
    `DTSTAMP:${sekarang}`,
    `DTSTART;VALUE=DATE:${tgl(s.tanggal)}`,
    `DTEND;VALUE=DATE:${tgl(besok)}`,
    'SUMMARY:🛢️ Ganti oli motor',
    `DESCRIPTION:Perkiraan odometer menyentuh ${Math.round(s.target)} km (ganti oli terakhir di ${Math.round(s.atur.odoOli)} km).`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:3 hari lagi ganti oli motor', 'TRIGGER:-P2DT17H', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Hari ini jadwal ganti oli motor', 'TRIGGER:PT7H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const file = new Blob([ics], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = 'ganti-oli.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

$('simpan-oli').onclick = () => {
  const interval = parseFloat($('input-interval-oli').value);
  const odoTeks = $('input-odo-oli').value.trim();
  const odo = odoTeks ? parseFloat(odoTeks) : null;
  const err = $('err-oli');
  if (!(interval >= 100)) return (err.textContent = 'Interval minimal 100 km.');
  if (odoTeks && !(odo >= 0)) return (err.textContent = 'Odometer tidak valid.');
  const terbaru = odometerTerbaru(bacaCatatan());
  if (odo != null && terbaru != null && odo > terbaru) return (err.textContent = `Lebih besar dari odometer terbaru (${fmtAngka1.format(terbaru)} km). Coba cek lagi.`);
  err.textContent = '';
  simpanPengaturan({ ...bacaPengaturan(), intervalOli: interval, odoOli: odo });
  tampilkanSemua();
  alert(odo == null ? 'Interval disimpan.' : `Tersimpan. Ganti oli berikutnya di odometer ${fmtAngka1.format(odo + interval)} km.`);
};

/* ---------- Jalankan ---------- */

function tampilkanSemua() {
  tampilkanHariIni();
  tampilkanGrafik();
  tampilkanRiwayat();
  tampilkanPengaturan();
  tampilkanOli();
}
tampilkanSemua();

// Perbarui saat aplikasi dibuka lagi (misal ganti hari)
document.addEventListener('visibilitychange', () => { if (!document.hidden) tampilkanSemua(); });

// Service worker: supaya aplikasi tetap bisa dibuka tanpa internet
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
