/* =========================================================
   Bensin — tracker biaya Pertalite perjalanan ke kantor
   Semua data disimpan di localStorage (memori browser di HP).
   Teks di layar memakai bahasa Inggris (seperti aplikasi Focus),
   angka tetap format Indonesia (Rp 6.753 · 31,4 km).

   Rumus:
     jarak (km)  = odometer pulang - odometer berangkat
     liter       = jarak ÷ km/l (dari layar trip motor)
     biaya (Rp)  = liter × harga per liter
   ========================================================= */

// Nama penyimpanan JANGAN diganti: data lama tersimpan dengan nama ini
const KUNCI_DATA = 'bensin-kantor:catatan';
const KUNCI_ATUR = 'bensin-kantor:pengaturan';
const HARGA_AWAL = 10000;        // Pertalite Rp10.000/liter
const INTERVAL_OLI_AWAL = 2000;  // ganti oli tiap 2.000 km
const ODO_OLI_AWAL = 47255;      // ganti oli terakhir (diisi sekali saat update)
const HARI_PERINGATAN = 3;       // pengingat oli muncul kalau tinggal <= 3 hari
const TEMA_AWAL = 'rose';

const $ = (id) => document.getElementById(id);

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
  const awal = { harga: HARGA_AWAL, intervalOli: INTERVAL_OLI_AWAL, odoOli: null, tema: TEMA_AWAL };
  try { return { ...awal, ...JSON.parse(localStorage.getItem(KUNCI_ATUR)) }; }
  catch { return awal; }
}
function simpanPengaturan(atur) {
  localStorage.setItem(KUNCI_ATUR, JSON.stringify(atur));
}

// Sekali saja: isi odometer oli terakhir (47.255 km) kalau belum pernah diisi
(function isiOliAwal() {
  const atur = bacaPengaturan();
  if (atur.oliAwalTerisi) return;
  if (atur.odoOli == null) atur.odoOli = ODO_OLI_AWAL;
  atur.oliAwalTerisi = true;
  simpanPengaturan(atur);
})();

/* ---------- Tema warna ---------- */

// [kode, nama, warna contoh (latar, aksen, angka)]
const TEMA = [
  ['peach', 'Peach', ['#eff1f5', '#e64553', '#fe640b']],
  ['laut', 'Ocean', ['#eff1f5', '#1e66f5', '#1b7f96']],
  ['ungu', 'Lavender', ['#eff1f5', '#8839ef', '#c03fa0']],
  ['rose', 'Rosé', ['#faf4ed', '#a8566e', '#286983']],
  ['nord', 'Nord', ['#eceff4', '#4c6f99', '#3b7e8c']],
  ['hutan', 'Forest', ['#f4f0d9', '#4f7d3c', '#b36d16']],
];
function terapkanTema(kode) {
  document.documentElement.dataset.tema = kode || TEMA_AWAL;
  // warna status bar iPhone ikut latar tema
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', bg));
}
terapkanTema(bacaPengaturan().tema);

/* ---------- Alat bantu ---------- */

// Tanggal lokal "YYYY-MM-DD" (bukan UTC, supaya tidak geser hari)
function tanggalLokal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function keDate(teks) {
  const [y, m, d] = teks.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// Angka & rupiah: format Indonesia. Tanggal: bahasa Inggris.
const fmtRupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const fmtAngka0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const fmtAngka1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const fmtAngka2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupiah = (n) => fmtRupiah.format(Math.round(n));
const rpKecil = (n) => `<small>Rp</small>${fmtAngka0.format(Math.round(n))}`; // untuk kartu statistik
const km = (n) => `${fmtAngka1.format(n)} km`;
const BAHASA = 'en-GB';
const tglPendek = (t) => keDate(t).toLocaleDateString(BAHASA, { weekday: 'short', day: 'numeric', month: 'short' });
const tglPanjang = (d) => d.toLocaleDateString(BAHASA, { weekday: 'long', day: 'numeric', month: 'long' });
const namaBulan = (y, m) => new Date(y, m, 1).toLocaleDateString(BAHASA, { month: 'long', year: 'numeric' });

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
  let biaya = 0, jarak = 0, liter = 0, hari = 0;
  for (const c of daftar) {
    const h = hitung(c);
    if (!h) continue;
    biaya += h.biaya; jarak += h.jarak; liter += h.liter; hari++;
  }
  return { biaya, jarak, liter, hari, rata: hari ? biaya / hari : 0, kml: liter ? jarak / liter : 0 };
}

function toast(pesan, ms = 3000) {
  const t = $('toast');
  t.textContent = pesan;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), ms);
}

/* ---------- Navigasi tab ---------- */

document.querySelectorAll('nav.bottom button').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('nav.bottom button').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === btn.dataset.tab));
    sembunyikanTooltip();
    window.scrollTo(0, 0);
    tampilkanSemua();
  });
});

/* =========================================================
   SHEET (jendela dari bawah)
   ========================================================= */

const ov = $('ov-catat');
function bukaSheet(html, fokus = true) {
  $('isi-sheet').innerHTML = html;
  ov.classList.add('show');
  const pertama = ov.querySelector('input');
  if (fokus && pertama) setTimeout(() => pertama.focus(), 300);
}
function tutupSheet() { ov.classList.remove('show'); }
ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-tutup]')) tutupSheet(); });

/* =========================================================
   TAB 1: TODAY
   ========================================================= */

function tampilkanHariIni() {
  const hariIni = tanggalLokal();
  const daftar = bacaCatatan();
  const catatan = daftar.find((c) => c.tanggal === hariIni);
  const h = catatan && hitung(catatan);

  const jam = new Date().getHours();
  $('sapaan').textContent = jam < 12 ? 'Good morning 👋' : jam < 18 ? 'Good afternoon 👋' : 'Good evening 👋';
  $('label-tanggal').textContent = new Date().toLocaleDateString(BAHASA, { weekday: 'short', day: 'numeric', month: 'short' });

  // Kartu statistik
  const r = ringkas(daftar.filter((c) => c.tanggal.startsWith(hariIni.slice(0, 7))));
  $('stat-hari').innerHTML = h ? rpKecil(h.biaya) : '–';
  $('stat-bulan').innerHTML = rpKecil(r.biaya);
  $('stat-ngantor').textContent = r.hari;
  $('bulan-km').textContent = km(r.jarak);
  $('bulan-liter').textContent = `${fmtAngka2.format(r.liter)} L`;
  $('bulan-rata').textContent = r.hari ? rupiah(r.rata) : '–';
  $('bulan-kml').textContent = r.hari ? `${fmtAngka1.format(r.kml)} km/l` : '–';

  // Tombol utama sesuai kondisi
  const aksi = $('aksi-hari-ini');
  if (!catatan) {
    aksi.innerHTML = `<button class="btn big primary" id="btn-aksi">🌅 Heading out</button>`;
    $('btn-aksi').onclick = sheetBerangkat;
  } else if (!h) {
    aksi.innerHTML = `
      <button class="btn big primary" id="btn-aksi">🌇 Back home</button>
      <p class="hint center">You left at <b>${fmtAngka1.format(catatan.odoPagi)}</b> km</p>`;
    $('btn-aksi').onclick = () => sheetPulang(catatan.id);
  } else {
    aksi.innerHTML = `
      <div class="card selesai">
        <div class="centang">✓</div>
        <div><b>Today's ride is logged</b>
          <span class="meta">${km(h.jarak)} · ${fmtAngka2.format(h.liter)} L · ${fmtAngka1.format(catatan.kml)} km/l</span></div>
      </div>
      <button class="btn ghost" id="btn-aksi">Edit today's log</button>`;
    $('btn-aksi').onclick = () => sheetEdit(catatan.id);
  }
}

function sheetBerangkat() {
  const terakhir = [...bacaCatatan()].reverse().find((c) => c.odoSore != null);
  bukaSheet(`
    <h1>🌅 Heading out</h1>
    <label class="col">Odometer now (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-pagi" value="${aman(terakhir ? terakhir.odoSore : '')}" placeholder="e.g. 48123">
    </label>
    ${terakhir ? `<p class="hint">Filled in from your last ride home. Change it if it's different.</p>` : ''}
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>`);
  $('btn-simpan').onclick = () => {
    const pagi = parseFloat($('in-pagi').value);
    if (!(pagi >= 0)) return ($('err-sheet').textContent = 'Please enter your odometer reading.');
    const daftar = bacaCatatan();
    daftar.push({ id: buatId(), tanggal: tanggalLokal(), odoPagi: pagi, odoSore: null, kml: null, harga: bacaPengaturan().harga, catatan: '' });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast('Ride safe 🏍️');
  };
}

function sheetPulang(id) {
  const c = bacaCatatan().find((x) => x.id === id);
  bukaSheet(`
    <h1>🌇 Back home</h1>
    <p class="hint">You left at <b>${fmtAngka1.format(c.odoPagi)}</b> km</p>
    <label class="col">Odometer now (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-sore" placeholder="e.g. ${aman(Math.round(c.odoPagi + 30))}">
    </label>
    <label class="col">Fuel economy on your trip meter (km/l)
      <input type="number" inputmode="decimal" step="0.1" id="in-kml" placeholder="e.g. 45">
    </label>
    <div class="perkiraan" id="perkiraan"></div>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>
    <button class="btn ghost" id="btn-ubah">Fix the morning odometer</button>`);

  // Perkiraan biaya langsung muncul saat mengetik
  const perbarui = () => {
    const h = hitung({ ...c, odoSore: parseFloat($('in-sore').value), kml: parseFloat($('in-kml').value) });
    $('perkiraan').innerHTML = h && h.jarak > 0 && isFinite(h.biaya) ? `${km(h.jarak)} · ${fmtAngka2.format(h.liter)} L<br><b>${rupiah(h.biaya)}</b>` : '';
  };
  $('in-sore').oninput = $('in-kml').oninput = perbarui;

  $('btn-simpan').onclick = () => {
    const sore = parseFloat($('in-sore').value);
    const kml = parseFloat($('in-kml').value);
    const err = cekAngka(c.odoPagi, sore, kml);
    if (err) return ($('err-sheet').textContent = err);
    const daftar = bacaCatatan();
    Object.assign(daftar.find((x) => x.id === id), { odoSore: sore, kml });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast(`Logged ✓ ${rupiah(hitung({ ...c, odoSore: sore, kml }).biaya)} today`);
  };
  $('btn-ubah').onclick = () => sheetEdit(id);
}

// Validasi angka. Mengembalikan pesan error, atau '' kalau aman.
function cekAngka(pagi, sore, kml) {
  if (!(sore >= 0)) return 'Please enter the odometer when you got home.';
  if (sore <= pagi) return 'The home odometer should be higher than the morning one.';
  if (sore - pagi > 500) return 'That is over 500 km. Please double-check the numbers.';
  if (!(kml > 0)) return 'Please enter the km/l from your trip meter.';
  if (kml > 150) return 'That km/l looks too high. Please double-check it.';
  return '';
}

/* =========================================================
   OLI: ring + perkiraan tanggal ganti oli
     km per hari  = (odometer terbaru − odometer awal) ÷ jumlah hari (30 hari terakhir)
     sisa km      = (odometer oli terakhir + interval) − odometer terbaru
     hari lagi    = sisa km ÷ km per hari
   ========================================================= */

function odometerTerbaru(daftar) {
  let maks = null;
  for (const c of daftar) {
    for (const v of [c.odoPagi, c.odoSore]) if (v != null && (maks == null || v > maks)) maks = v;
  }
  return maks;
}

function kmPerHariKalender(daftar) {
  const batas = new Date(); batas.setDate(batas.getDate() - 30);
  let isi = daftar.filter((c) => keDate(c.tanggal) >= batas);
  if (isi.length < 2) isi = daftar;
  if (isi.length < 2) return null;
  const awal = isi[0], akhir = isi[isi.length - 1];
  const hari = Math.round((keDate(akhir.tanggal) - keDate(awal.tanggal)) / 86400000) + 1;
  const jarak = odometerTerbaru(isi) - awal.odoPagi;
  if (hari < 3 || jarak <= 0) return null;
  return jarak / hari;
}

function statusOli() {
  const atur = bacaPengaturan();
  if (atur.odoOli == null) return null;
  const daftar = bacaCatatan();
  const terbaru = odometerTerbaru(daftar);
  const odoNow = terbaru != null && terbaru > atur.odoOli ? terbaru : atur.odoOli;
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
  const s = statusOli();
  const ring = $('ring-oli');
  const keliling = 2 * Math.PI * 88;
  ring.style.strokeDasharray = keliling;

  if (!s) {
    ring.style.strokeDashoffset = keliling;
    $('oli-angka').textContent = '–';
    $('oli-angka').className = 'days';
    $('oli-label').textContent = 'not set yet';
    $('oli-next').textContent = 'Add your last oil change in You';
    $('oli-peringatan').innerHTML = '';
    $('oli-kartu').innerHTML = `<p class="hint" style="margin:0">Not set yet.</p>`;
    return;
  }

  const persen = Math.min(1, Math.max(0, s.terpakai / s.atur.intervalOli));
  ring.style.strokeDashoffset = keliling * (1 - persen);
  ring.setAttribute('class', `ring-fg ${s.level}`);
  $('oli-angka').className = `days ${s.level}`;
  $('oli-angka').textContent = s.level === 'lewat' ? `+${fmtAngka0.format(-s.sisa)}` : fmtAngka0.format(s.sisa);
  $('oli-label').textContent = s.level === 'lewat' ? 'km overdue' : 'km to oil change';

  $('oli-next').innerHTML = s.level === 'lewat'
    ? `Oil change was due at <b>${km(s.target)}</b>`
    : s.tanggal ? `Next oil change around <b>${tglPanjang(s.tanggal)}</b>` : 'A date estimate shows up after 3 days of logs';

  // Kartu peringatan di atas tombol utama
  if (s.level === 'aman') {
    $('oli-peringatan').innerHTML = '';
  } else {
    const hari = Math.ceil(s.hariLagi);
    $('oli-peringatan').innerHTML = `
      <div class="card peringatan ${s.level}">
        <h3>${s.level === 'lewat' ? '⚠️ Time for an oil change' : '🛢️ Oil change coming up'}</h3>
        <p>${s.level === 'lewat'
          ? `You're <b>${fmtAngka0.format(-s.sisa)} km</b> past due.`
          : `<b>${fmtAngka0.format(s.sisa)} km</b> left, about ${hari <= 1 ? '<b>a day</b>' : `<b>${hari} days</b>`} away.`}</p>
        <div class="btn-baris">
          ${s.tanggal ? `<button class="btn" data-kalender>📅 Calendar</button>` : ''}
          <button class="btn primary" data-sudah-oli>Oil changed</button>
        </div>
      </div>`;
  }

  // Kartu detail oli di bawah
  $('oli-kartu').innerHTML = `
    <div class="baris-info"><span>Last change</span><b>${km(s.atur.odoOli)}</b></div>
    <div class="baris-info"><span>Next change</span><b>${km(s.target)}</b></div>
    <div class="baris-info"><span>Used so far</span><b>${fmtAngka0.format(Math.max(0, s.terpakai))} of ${fmtAngka0.format(s.atur.intervalOli)} km</b></div>
    <div class="baris-info"><span>You ride about</span><b>${s.laju ? `${fmtAngka1.format(s.laju)} km/day` : '–'}</b></div>
    <div class="btn-baris" style="margin-top:12px">
      ${s.tanggal ? `<button class="btn" data-kalender>📅 Add to Calendar</button>` : ''}
      <button class="btn" data-sudah-oli>🛢️ Oil changed</button>
    </div>`;

  document.querySelectorAll('[data-kalender]').forEach((b) => (b.onclick = () => unduhKalenderOli(s)));
  document.querySelectorAll('[data-sudah-oli]').forEach((b) => (b.onclick = () => sheetGantiOli(s.odoNow)));
}

function sheetGantiOli(odoSaran) {
  bukaSheet(`
    <h1>🛢️ Oil changed</h1>
    <label class="col">Odometer at the oil change (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-oli" value="${aman(odoSaran ?? '')}">
    </label>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>`);
  $('btn-simpan').onclick = () => {
    const odo = parseFloat($('in-oli').value);
    if (!(odo >= 0)) return ($('err-sheet').textContent = 'Please enter a valid odometer reading.');
    simpanPengaturan({ ...bacaPengaturan(), odoOli: odo, tglOli: tanggalLokal() });
    tutupSheet();
    tampilkanSemua();
    toast(`Saved ✓ Next oil change at ${km(odo + bacaPengaturan().intervalOli)}`);
  };
}

// File .ics untuk Kalender iPhone: acara sepanjang hari di tanggal perkiraan,
// alarm 3 hari sebelumnya (07.00) dan di hari H (07.00).
function unduhKalenderOli(s) {
  const tgl = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const besok = new Date(s.tanggal); besok.setDate(besok.getDate() + 1);
  const sekarang = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bensin//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:oli-${s.target}@bensin-kantor`,
    `DTSTAMP:${sekarang}`,
    `DTSTART;VALUE=DATE:${tgl(s.tanggal)}`,
    `DTEND;VALUE=DATE:${tgl(besok)}`,
    'SUMMARY:🛢️ Motorbike oil change',
    `DESCRIPTION:Odometer should reach about ${Math.round(s.target)} km (last change at ${Math.round(s.atur.odoOli)} km).`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Oil change in 3 days', 'TRIGGER:-P2DT17H', 'END:VALARM',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Oil change today', 'TRIGGER:PT7H', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'oil-change.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* =========================================================
   TAB 2: STATS (batang biaya per hari dalam satu bulan)
   ========================================================= */

let bulanGrafik = (() => { const d = new Date(); return { y: d.getFullYear(), m: d.getMonth() }; })();

$('bulan-sebelum').onclick = () => geserBulan(-1);
$('bulan-sesudah').onclick = () => geserBulan(1);
function geserBulan(arah) {
  const d = new Date(bulanGrafik.y, bulanGrafik.m + arah, 1);
  bulanGrafik = { y: d.getFullYear(), m: d.getMonth() };
  sembunyikanTooltip();
  tampilkanGrafik();
}

function tampilkanGrafik() {
  const { y, m } = bulanGrafik;
  const sekarang = new Date();
  $('label-bulan').textContent = namaBulan(y, m);
  $('bulan-sesudah').disabled = y > sekarang.getFullYear() || (y === sekarang.getFullYear() && m >= sekarang.getMonth());

  const awalan = `${y}-${String(m + 1).padStart(2, '0')}`;
  const isiBulan = bacaCatatan().filter((c) => c.tanggal.startsWith(awalan));
  const r = ringkas(isiBulan);
  $('grafik-total').textContent = rupiah(r.biaya);
  $('grafik-km').textContent = fmtAngka0.format(r.jarak);
  $('grafik-hari').textContent = r.hari;
  $('grafik-rata').innerHTML = r.hari ? rpKecil(r.rata) : '–';

  const wadah = $('grafik');
  if (!r.hari) {
    wadah.innerHTML = `<p class="empty-msg">No complete logs this month yet.</p>`;
    return;
  }

  const jumlahHari = new Date(y, m + 1, 0).getDate();
  const perHari = [];
  for (let d = 1; d <= jumlahHari; d++) {
    const tgl = `${awalan}-${String(d).padStart(2, '0')}`;
    const c = isiBulan.find((x) => x.tanggal === tgl);
    perHari.push({ d, tgl, c, h: c ? hitung(c) : null });
  }

  const W = 340, H = 200, kiri = 34, bawah = 22, atas = 8;
  const lebarPlot = W - kiri - 4, tinggiPlot = H - bawah - atas;
  const maks = Math.max(...perHari.map((p) => p.h?.biaya || 0));
  const langkah = skalaRapi(maks);
  const puncak = langkah * Math.ceil(maks / langkah);
  const slot = lebarPlot / jumlahHari;
  const lebarBatang = Math.max(2, slot - 2); // jarak 2px antar batang
  const yDari = (v) => atas + tinggiPlot - (v / puncak) * tinggiPlot;

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Daily fuel cost, ${namaBulan(y, m)}">`;
  for (let v = 0; v <= puncak + 0.001; v += langkah) {
    const yy = yDari(v);
    svg += `<line class="grid" x1="${kiri}" x2="${W - 4}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text class="teks-sumbu" x="${kiri - 6}" y="${yy + 3}" text-anchor="end">${v >= 1000 ? fmtAngka1.format(v / 1000) + 'k' : v}</text>`;
  }
  perHari.forEach((p, i) => {
    const x = kiri + i * slot + (slot - lebarBatang) / 2;
    if (p.h && p.h.biaya > 0) {
      const yy = yDari(p.h.biaya);
      const r4 = Math.min(4, lebarBatang / 2, atas + tinggiPlot - yy);
      svg += `<path class="batang" data-i="${i}" d="M${x},${atas + tinggiPlot} V${yy + r4} Q${x},${yy} ${x + r4},${yy} H${x + lebarBatang - r4} Q${x + lebarBatang},${yy} ${x + lebarBatang},${yy + r4} V${atas + tinggiPlot} Z"/>`;
    }
    if (p.d === 1 || p.d % 5 === 0) {
      svg += `<text class="teks-sumbu" x="${kiri + i * slot + slot / 2}" y="${H - 6}" text-anchor="middle">${p.d}</text>`;
    }
  });
  perHari.forEach((p, i) => {
    if (p.h) svg += `<rect class="area-sentuh" data-i="${i}" x="${kiri + i * slot}" y="${atas}" width="${slot}" height="${tinggiPlot}"/>`;
  });
  wadah.innerHTML = svg + `</svg>`;

  wadah.querySelectorAll('.area-sentuh').forEach((el) => {
    const tampil = () => {
      const p = perHari[+el.dataset.i];
      wadah.querySelectorAll('.batang').forEach((b) => b.classList.toggle('dipilih', b.dataset.i === el.dataset.i));
      const kotak = el.getBoundingClientRect();
      const batang = wadah.querySelector(`.batang[data-i="${el.dataset.i}"]`);
      tampilkanTooltip(kotak.left + kotak.width / 2, (batang ? batang.getBoundingClientRect().top : kotak.bottom) - 8,
        `${aman(tglPendek(p.tgl))}<br><b>${rupiah(p.h.biaya)}</b><br>${km(p.h.jarak)} · ${fmtAngka1.format(p.c.kml)} km/l`);
    };
    el.addEventListener('click', tampil);
    el.addEventListener('mouseenter', tampil);
  });
}

function skalaRapi(maks) {
  const kasar = maks / 4 || 1;
  const pangkat = Math.pow(10, Math.floor(Math.log10(kasar)));
  for (const k of [1, 2, 2.5, 5, 10]) if (k * pangkat >= kasar) return k * pangkat;
  return 10 * pangkat;
}

const tooltip = $('tooltip');
function tampilkanTooltip(x, y, html) {
  tooltip.innerHTML = html;
  tooltip.hidden = false;
  const lebar = tooltip.offsetWidth;
  tooltip.style.left = `${Math.min(Math.max(x, lebar / 2 + 8), window.innerWidth - lebar / 2 - 8)}px`;
  tooltip.style.top = `${Math.max(y, tooltip.offsetHeight + 8)}px`;
}
function sembunyikanTooltip() {
  tooltip.hidden = true;
  document.querySelectorAll('.batang.dipilih').forEach((b) => b.classList.remove('dipilih'));
}
document.addEventListener('click', (e) => { if (!e.target.closest('.area-sentuh')) sembunyikanTooltip(); });
window.addEventListener('scroll', sembunyikanTooltip, { passive: true });

/* =========================================================
   TAB 3: HISTORY
   ========================================================= */

function tampilkanRiwayat() {
  const daftar = bacaCatatan().slice().reverse(); // terbaru di atas
  const wadah = $('daftar-riwayat');
  if (!daftar.length) {
    wadah.innerHTML = `<p class="empty-msg">No logs yet. Start from <b>Today</b>, or tap <b>+ Add</b> to fill in a day you missed.</p>`;
    return;
  }
  const grup = new Map();
  for (const c of daftar) {
    const k = c.tanggal.slice(0, 7);
    if (!grup.has(k)) grup.set(k, []);
    grup.get(k).push(c);
  }
  let html = '';
  for (const [k, isi] of grup) {
    const [y, m] = k.split('-').map(Number);
    html += `<h2 class="grup-bulan"><span>${namaBulan(y, m - 1)}</span><span>${rupiah(ringkas(isi).biaya)}</span></h2>`;
    for (const c of isi) {
      const h = hitung(c);
      html += `
        <button class="h-item" data-id="${aman(c.id)}">
          <span><b>${aman(tglPendek(c.tanggal))}</b>
            <span class="meta">${h ? `${km(h.jarak)} · ${fmtAngka1.format(c.kml)} km/l` : 'Not back home yet'}${c.catatan ? ' · ' + aman(c.catatan) : ''}</span>
          </span>
          <span class="kanan">${h ? `<b>${rupiah(h.biaya)}</b><span class="meta">${fmtAngka2.format(h.liter)} L</span>` : '<span class="belum">–</span>'}</span>
        </button>`;
    }
  }
  wadah.innerHTML = html;
  wadah.querySelectorAll('.h-item').forEach((el) => (el.onclick = () => sheetEdit(el.dataset.id)));
}

$('tombol-tambah').onclick = () => sheetEdit(null);

// Sheet tambah / edit (id null = tambah baru)
function sheetEdit(id) {
  const c = id ? bacaCatatan().find((x) => x.id === id) : null;
  bukaSheet(`
    <h1>${c ? 'Edit log' : 'Add a log'}</h1>
    <label class="col">Date<input type="date" id="e-tanggal" value="${aman(c ? c.tanggal : tanggalLokal())}" max="${tanggalLokal()}"></label>
    <label class="col">Morning odometer (km)<input type="number" inputmode="decimal" step="0.1" id="e-pagi" value="${aman(c?.odoPagi ?? '')}"></label>
    <label class="col">Evening odometer (km)<input type="number" inputmode="decimal" step="0.1" id="e-sore" value="${aman(c?.odoSore ?? '')}"></label>
    <label class="col">Trip meter economy (km/l)<input type="number" inputmode="decimal" step="0.1" id="e-kml" value="${aman(c?.kml ?? '')}"></label>
    <label class="col">Price per liter (Rp)<input type="number" inputmode="numeric" id="e-harga" value="${aman(c ? c.harga : bacaPengaturan().harga)}"></label>
    <label class="col">Note (optional)<input type="text" id="e-catatan" maxlength="80" value="${aman(c?.catatan ?? '')}"></label>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>
    ${c ? `<button class="btn danger" id="btn-hapus">Delete this log</button>` : ''}`, false);

  $('btn-simpan').onclick = () => {
    const tanggal = $('e-tanggal').value;
    const pagi = parseFloat($('e-pagi').value);
    const soreTeks = $('e-sore').value.trim();
    const kmlTeks = $('e-kml').value.trim();
    const harga = parseFloat($('e-harga').value);
    const salah = (t) => ($('err-sheet').textContent = t);
    if (!tanggal) return salah('Please pick a date.');
    if (tanggal > tanggalLokal()) return salah("The date can't be in the future.");
    if (!(pagi >= 0)) return salah('Please enter the morning odometer.');
    if (!(harga > 0)) return salah('Please enter the price per liter.');
    // Odometer pulang & km/l boleh kosong dua-duanya (belum pulang), tapi tidak salah satu
    let sore = null, kml = null;
    if (soreTeks || kmlTeks) {
      sore = parseFloat(soreTeks);
      kml = parseFloat(kmlTeks);
      const err = cekAngka(pagi, sore, kml);
      if (err) return salah(err);
    }
    const daftar = bacaCatatan();
    if (daftar.some((x) => x.tanggal === tanggal && x.id !== id)) return salah('That date already has a log. Edit that one instead.');
    const data = { tanggal, odoPagi: pagi, odoSore: sore, kml, harga, catatan: $('e-catatan').value.trim() };
    if (c) Object.assign(daftar.find((x) => x.id === id), data);
    else daftar.push({ id: buatId(), ...data });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast('Saved ✓');
  };
  if (c) $('btn-hapus').onclick = () => {
    if (!confirm('Delete this log?')) return;
    simpanCatatan(bacaCatatan().filter((x) => x.id !== id));
    tutupSheet();
    tampilkanSemua();
    toast('Log deleted');
  };
}

/* =========================================================
   TAB 4: YOU (pengaturan)
   ========================================================= */

function tampilkanPengaturan() {
  const atur = bacaPengaturan();
  $('pilih-tema').innerHTML = TEMA.map(([kode, nama, warna]) => `
    <button class="tema-btn ${kode === atur.tema ? 'on' : ''}" data-tema="${kode}">
      <span class="swatch">${warna.map((w) => `<i style="background:${w}"></i>`).join('')}</span>${nama}
    </button>`).join('');
  $('pilih-tema').querySelectorAll('.tema-btn').forEach((b) => (b.onclick = () => {
    simpanPengaturan({ ...bacaPengaturan(), tema: b.dataset.tema });
    terapkanTema(b.dataset.tema);
    tampilkanPengaturan();
    toast(`${b.textContent.trim()} theme on ✓`);
  }));
  $('input-harga').value = atur.harga;
  $('input-interval-oli').value = atur.intervalOli;
  $('input-odo-oli').value = atur.odoOli ?? '';
}

$('simpan-atur').onclick = () => {
  const harga = parseFloat($('input-harga').value);
  const interval = parseFloat($('input-interval-oli').value);
  const odoTeks = $('input-odo-oli').value.trim();
  const odo = odoTeks ? parseFloat(odoTeks) : null;
  const err = $('err-atur');
  if (!(harga > 0)) return (err.textContent = 'The price must be more than 0.');
  if (!(interval >= 100)) return (err.textContent = 'The oil interval must be at least 100 km.');
  if (odoTeks && !(odo >= 0)) return (err.textContent = "That oil odometer doesn't look right.");
  err.textContent = '';
  simpanPengaturan({ ...bacaPengaturan(), harga, intervalOli: interval, odoOli: odo });
  tampilkanSemua();
  toast('Saved ✓');
};

// Ekspor cadangan: di iPhone muncul menu Share (Save to Files / kirim ke WhatsApp)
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
    if (!confirm(`Restore ${data.catatan.length} logs? This replaces the data on this phone.`)) return;
    simpanCatatan(data.catatan);
    if (data.pengaturan) simpanPengaturan({ ...data.pengaturan, oliAwalTerisi: true });
    terapkanTema(bacaPengaturan().tema);
    tampilkanSemua();
    toast('Backup restored ✓');
  } catch {
    toast("That backup file isn't valid", 4500);
  }
};

/* ---------- Jalankan ---------- */

function tampilkanSemua() {
  tampilkanHariIni();
  tampilkanOli();
  tampilkanGrafik();
  tampilkanRiwayat();
  tampilkanPengaturan();
}
tampilkanSemua();

// Perbarui saat aplikasi dibuka lagi (misal ganti hari)
document.addEventListener('visibilitychange', () => { if (!document.hidden) tampilkanSemua(); });

// Service worker: supaya aplikasi tetap bisa dibuka tanpa internet
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
