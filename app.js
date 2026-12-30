/* =========================================================
   Ride — tracker biaya Pertalite perjalanan ke kantor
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
const KUNCI_ISI = 'bensin-kantor:isi'; // riwayat isi bensin
const TANGKI_AWAL = 8;           // Honda PCX 150 (2018): tangki 8 liter
const CADANGAN_AWAL = 1;         // sisakan minimal 1 liter biar nggak perlu beli eceran
const BOTOL_AWAL = 0.8;          // satu botol eceran jarang pas 1 liter

// Jenis perjalanan: [kode, emoji, nama]
const JENIS = [
  ['office', '🏢', 'Office'],
  ['office-plus', '🏢☕', 'Office + hangout'],
  ['krl', '🚉', 'KRL station'],
  ['krl-plus', '🚉☕', 'KRL + hangout'],
  ['weekend-trip', '🛣️', 'Weekend trip'],
  ['weekend-chill', '🌤️', 'Weekend chill'],
  ['off', '🛋️', 'Day off'],
];
const cariJenis = (k) => JENIS.find((j) => j[0] === k);
const namaJenis = (k) => { const j = cariJenis(k); return j ? `${j[1]} ${j[2]}` : ''; };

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
  const awal = { harga: HARGA_AWAL, intervalOli: INTERVAL_OLI_AWAL, odoOli: null, tema: TEMA_AWAL,
    tangki: TANGKI_AWAL, cadangan: CADANGAN_AWAL, botol: BOTOL_AWAL, rencana: null };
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

function bacaIsi() {
  try { return JSON.parse(localStorage.getItem(KUNCI_ISI)) || []; }
  catch { return []; }
}
function simpanIsi(daftar) {
  daftar.sort((a, b) => a.waktu.localeCompare(b.waktu));
  localStorage.setItem(KUNCI_ISI, JSON.stringify(daftar));
}

// Sekali saja: label perjalanan 4–18 Des 2026 (diingat-ingat oleh pemilik)
const LABEL_AWAL = {
  '2026-12-04': 'office-plus', '2026-12-05': 'weekend-trip', '2026-12-06': 'weekend-chill',
  '2026-12-07': 'krl-plus', '2026-12-08': 'krl', '2026-12-09': 'office-plus', '2026-12-10': 'office',
  '2026-12-11': 'office-plus', '2026-12-12': 'weekend-trip', '2026-12-13': 'weekend-chill',
  '2026-12-14': 'office', '2026-12-15': 'krl-plus', '2026-12-16': 'krl', '2026-12-17': 'office',
  '2026-12-18': 'krl-plus',
};
function isiLabelAwal(paksa = false) {
  if (bacaPengaturan().labelAwalTerisi && !paksa) return;
  const daftar = bacaCatatan();
  let ubah = false;
  for (const c of daftar) {
    if (!c.jenis && LABEL_AWAL[c.tanggal]) { c.jenis = LABEL_AWAL[c.tanggal]; ubah = true; }
  }
  if (ubah) simpanCatatan(daftar);
  simpanPengaturan({ ...bacaPengaturan(), labelAwalTerisi: true });
}
isiLabelAwal();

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

  // Ada hari yang bolong? Tawarkan isi otomatis
  const celah = cariCelah();
  $('celah-kartu').innerHTML = celah ? `
    <div class="card celah">
      <h3>🧩 ${celah.tanggal.length} day${celah.tanggal.length > 1 ? 's' : ''} not logged</h3>
      <p>${fmtAngka0.format(celah.km)} km between ${aman(tglPendek(celah.dari.tanggal))} and ${aman(tglPendek(celah.ke.tanggal))} has no log yet.</p>
      <div class="btn-baris">
        <button class="btn" data-celah-lewati>Skip</button>
        <button class="btn primary" data-celah>Fill in</button>
      </div>
    </div>` : '';
  if (celah) {
    $('celah-kartu').querySelector('[data-celah]').onclick = sheetCelah;
    $('celah-kartu').querySelector('[data-celah-lewati]').onclick = () => lewatiCelah(celah);
  }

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
  let jenis = rencanaAktif();
  bukaSheet(`
    <h1>🌅 Heading out</h1>
    <label class="col">Odometer now (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-pagi" value="${aman(terakhir ? terakhir.odoSore : '')}" placeholder="e.g. 48123">
    </label>
    ${terakhir ? `<p class="hint">Filled in from your last ride home. Change it if it's different.</p>` : ''}
    <label class="col">Where to today?</label>
    ${htmlChipJenis(jenis)}
    <div id="vonis-pagi"></div>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>`, false);
  const tampilVonis = () => ($('vonis-pagi').innerHTML = jenis ? htmlVonis(ramal(jenis), 'today') : '');
  tampilVonis();
  pasangChipJenis($('isi-sheet'), (j) => { jenis = j; tampilVonis(); });
  $('btn-simpan').onclick = () => {
    const pagi = parseFloat($('in-pagi').value);
    if (!(pagi >= 0)) return ($('err-sheet').textContent = 'Please enter your odometer reading.');
    const daftar = bacaCatatan();
    daftar.push({ id: buatId(), tanggal: tanggalLokal(), odoPagi: pagi, odoSore: null, kml: null, harga: bacaPengaturan().harga, catatan: '', jenis });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast('Ride safe 🏍️');
    if (cariCelah()) setTimeout(sheetCelah, 450);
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
    <label class="col">Today's ride</label>
    ${htmlChipJenis(c.jenis)}
    <div class="perkiraan" id="perkiraan"></div>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>
    <button class="btn ghost" id="btn-ubah">Fix the morning odometer</button>`);
  let jenis = c.jenis || null;
  pasangChipJenis($('isi-sheet'), (j) => (jenis = j));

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
    Object.assign(daftar.find((x) => x.id === id), { odoSore: sore, kml, jenis });
    simpanCatatan(daftar);
    tampilkanSemua();
    toast(`Logged ✓ ${rupiah(hitung({ ...c, odoSore: sore, kml }).biaya)} today`);
    sheetRencana(true); // langsung tanya: besok mau ke mana?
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
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ride//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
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
   BENSIN: perkiraan sisa bensin di tangki & cukup/tidak untuk besok
     Titik nol   = isi full tank terakhir (tangki = 8 L)
     Sisa        = tangki + isi setelahnya − terpakai sejak full tank
     Terpakai    = km ÷ km/l harian (dari layar trip) × faktor koreksi
     Faktor      = dicocokkan otomatis tiap 2 kali full tank:
                   liter yang benar-benar masuk ÷ liter menurut trip meter
     Kebutuhan   = rata-rata km jenis perjalanan itu ÷ km/l rata-rata
   ========================================================= */

const L = (n) => `${fmtAngka1.format(n)} L`;
const VONIS = { aman: ['✅', "You're good"], mepet: ['⚠️', 'Cutting it close'], isi: ['⛽', 'Fill up first'] };

// km/l rata-rata 10 catatan terakhir (menurut trip meter)
function kmlRata(daftar) {
  const r = ringkas(daftar.filter((c) => hitung(c) && !c.estimasi).slice(-10));
  return r.kml || 40;
}

// Liter terpakai antara odometer a dan b. Km yang tidak tercatat pakai km/l rata-rata.
function literTerpakai(daftar, a, b) {
  if (!(b > a)) return 0;
  let liter = 0, tercatat = 0;
  for (const c of daftar) {
    if (!hitung(c)) continue;
    const lewat = Math.min(c.odoSore, b) - Math.max(c.odoPagi, a);
    if (lewat > 0) { liter += lewat / c.kml; tercatat += lewat; }
  }
  return liter + Math.max(0, b - a - tercatat) / kmlRata(daftar);
}

// Bandingkan trip meter dengan bensin yang benar-benar masuk di antara dua full tank
function faktorKoreksi(daftar, isi) {
  let perkiraan = 0, nyata = 0, n = 0, A = null, antara = 0;
  for (const r of isi) {
    if (r.full) {
      if (A) {
        const e = literTerpakai(daftar, A.odo, r.odo);
        if (e >= 1) { perkiraan += e; nyata += antara + r.liter; n++; }
      }
      A = r; antara = 0;
    } else if (A) antara += r.liter;
  }
  return { faktor: n ? Math.min(1.4, Math.max(0.7, nyata / perkiraan)) : 1, n };
}

function statusBensin() {
  const isi = bacaIsi();
  const iFull = isi.map((r) => !!r.full).lastIndexOf(true);
  if (iFull < 0) return null;
  const atur = bacaPengaturan();
  const daftar = bacaCatatan();
  const A = isi[iFull];
  const setelah = isi.slice(iFull + 1);
  const { faktor, n } = faktorKoreksi(daftar, isi);
  const odoNow = Math.max(odometerTerbaru(daftar) ?? 0, ...isi.map((r) => r.odo));
  const terpakai = literTerpakai(daftar, A.odo, odoNow) * faktor;
  const liter = Math.min(atur.tangki, Math.max(0, atur.tangki + setelah.reduce((t, r) => t + r.liter, 0) - terpakai));
  const kml = kmlRata(daftar) / faktor; // km/l yang sebenarnya
  return { atur, liter, kml, faktor, nKalibrasi: n, A, adaBotol: setelah.some((r) => r.botol) };
}

// Kapan bensin menyentuh cadangan? Dihitung hari per hari:
//   hari pertama  = jenis perjalanan yang dipilih (kalau ada)
//   hari berikut  = rata-rata km hari yang sama (Senin, Selasa, …) dalam 4 minggu terakhir
//   belum ada data hari itu = rata-rata km per hari kalender
function tanggalIsi(b, jenis) {
  const daftar = bacaCatatan();
  const laju = kmPerHariKalender(daftar);
  if (laju == null) return null;
  const batas = new Date(); batas.setDate(batas.getDate() - 28);
  const perHari = Array.from({ length: 7 }, () => []);
  for (const c of daftar) {
    const h = hitung(c);
    if (h && !c.estimasi && keDate(c.tanggal) >= batas) perHari[keDate(c.tanggal).getDay()].push(h.jarak);
  }
  const rata = perHari.map((x) => (x.length ? x.reduce((t, v) => t + v, 0) / x.length : laju));
  const pertama = jenis ? kmJenis(daftar, jenis) : null;
  const d = keDate(hariRencana());
  let liter = b.liter;
  for (let i = 0; i < 60; i++) {
    const kmHari = i === 0 && pertama ? pertama.km : rata[d.getDay()];
    liter -= kmHari / b.kml;
    if (liter < b.atur.cadangan) return new Date(d);
    d.setDate(d.getDate() + 1);
  }
  return 'lama';
}

// Rata-rata km satu jenis perjalanan (6 terakhir). Belum ada data: rata-rata semua hari.
function kmJenis(daftar, jenis) {
  if (jenis === 'off') return { km: 0, tebakan: false };
  const lengkap = daftar.filter((c) => hitung(c));
  const sama = lengkap.filter((c) => c.jenis === jenis).slice(-6);
  const pakai = sama.length ? sama : lengkap.slice(-14);
  if (!pakai.length) return null;
  return { km: pakai.reduce((t, c) => t + hitung(c).jarak, 0) / pakai.length, tebakan: !sama.length };
}

function ramal(jenis) {
  const b = statusBensin();
  const k = kmJenis(bacaCatatan(), jenis);
  if (!b || !k) return null;
  const butuh = k.km / b.kml;
  const sisa = b.liter - butuh;
  const level = sisa < 0 ? 'isi' : sisa < b.atur.cadangan ? 'mepet' : 'aman';
  return { b, km: k.km, tebakan: k.tebakan, butuh, sisa, level };
}

// Rencana untuk hari apa? Kalau hari ini sudah pulang → besok, selain itu hari ini.
function hariRencana() {
  const t = tanggalLokal();
  const c = bacaCatatan().find((x) => x.tanggal === t);
  if (c && hitung(c)) { const d = new Date(); d.setDate(d.getDate() + 1); return tanggalLokal(d); }
  return t;
}
function rencanaAktif() {
  const tgl = hariRencana();
  if (tgl === tanggalLokal()) {
    const c = bacaCatatan().find((x) => x.tanggal === tgl);
    if (c?.jenis) return c.jenis;
  }
  const r = bacaPengaturan().rencana;
  return r && r.tanggal === tgl ? r.jenis : null;
}

function htmlVonis(r, kapan) {
  if (!r) return `<p class="hint">Log a full tank once, and Ride can tell you if you have enough.</p>`;
  const [ikon, judul] = VONIS[r.level];
  const Kapan = kapan[0].toUpperCase() + kapan.slice(1);
  const isi = r.level === 'aman'
    ? `${Kapan} needs ~${L(r.butuh)}. You'd still have ~${L(r.sisa)} after.`
    : r.level === 'mepet'
      ? `${Kapan} needs ~${L(r.butuh)}, leaving only ~${L(Math.max(0, r.sisa))}. Top up at a gas station so you don't end up buying bottles.`
      : `${Kapan} needs ~${L(r.butuh)}, but you only have ~${L(r.b.liter)}. Stop at a gas station first.`;
  return `<div class="vonis ${r.level}"><b>${ikon} ${judul}</b><span>${isi}${r.tebakan ? ' (A rough guess until you have a few rides of this type.)' : ''}</span></div>`;
}

// Deretan chip jenis perjalanan
function htmlChipJenis(terpilih) {
  return `<div class="pilih-jenis">${JENIS.map(([k, e, n]) =>
    `<button type="button" class="chip ${k === terpilih ? 'on' : ''}" data-jenis="${k}">${e} ${n}</button>`).join('')}</div>`;
}
function pasangChipJenis(wadah, onPilih, bisaKosong = false) {
  wadah.querySelectorAll('[data-jenis]').forEach((b) => (b.onclick = () => {
    const nyala = !(bisaKosong && b.classList.contains('on'));
    wadah.querySelectorAll('[data-jenis]').forEach((x) => x.classList.toggle('on', nyala && x === b));
    onPilih(nyala ? b.dataset.jenis : null);
  }));
}

/* ---------- Kartu bensin di Today ---------- */

function tampilkanBensin() {
  const w = $('bensin-kartu');
  const b = statusBensin();
  if (!b) {
    w.innerHTML = `
      <div class="card">
        <h3>⛽ Fuel</h3>
        <p class="hint" style="margin-top:0">Fill the tank all the way once and log it here. From then on Ride keeps track of what's left, and tells you if you have enough for tomorrow.</p>
        <button class="btn primary" data-isi>⛽ Log a fill-up</button>
      </div>`;
    w.querySelector('[data-isi]').onclick = sheetIsi;
    return;
  }
  const tgl = hariRencana();
  const kapan = tgl === tanggalLokal() ? 'today' : 'tomorrow';
  const jenis = rencanaAktif();
  const r = jenis ? ramal(jenis) : null;
  const persen = Math.round((b.liter / b.atur.tangki) * 100);
  const tIsi = tanggalIsi(b, jenis);
  const hari = tIsi == null ? '' : tIsi === 'lama' ? 'lasts a good while'
    : tanggalLokal(tIsi) <= tgl ? `fill up before ${kapan === 'today' ? 'today' : 'tomorrow'}'s ride`
      : `fill up by ~${tglPendek(tanggalLokal(tIsi))}`;
  w.innerHTML = `
    <div class="card bensin ${r ? r.level : ''}">
      <div class="bensin-atas">
        <div><span class="hint">Fuel left</span><b>~${L(b.liter)}</b></div>
        <span class="meta">${hari}</span>
      </div>
      <div class="tangki" aria-label="${persen}% full"><i style="width:${persen}%"></i></div>
      ${jenis ? `<p class="rencana-label">${kapan === 'today' ? 'Today' : 'Tomorrow'} · ${namaJenis(jenis)}</p>${htmlVonis(r, kapan)}` : ''}
      ${b.adaBotol ? `<p class="hint">Includes bottle fuel, so this is a rough guess until your next full tank.</p>` : ''}
      <div class="btn-baris">
        <button class="btn" data-rencana>${jenis ? '✏️ Change plan' : `🗺️ Plan ${kapan}`}</button>
        <button class="btn" data-isi>⛽ Filled up</button>
      </div>
    </div>`;
  w.querySelector('[data-isi]').onclick = sheetIsi;
  w.querySelector('[data-rencana]').onclick = () => sheetRencana(false);
}

// "Where to tomorrow?" — muncul sendiri setelah Back home
function sheetRencana(setelahPulang) {
  const tgl = hariRencana();
  const kapan = tgl === tanggalLokal() ? 'today' : 'tomorrow';
  bukaSheet(`
    <h1>🗺️ Where to ${kapan}?</h1>
    ${htmlChipJenis(rencanaAktif())}
    <div id="hasil-rencana"></div>
    <button class="btn ghost" data-tutup id="btn-rencana-tutup">${setelahPulang ? 'Not sure yet' : 'Close'}</button>`, false);
  const tampil = (jenis) => {
    $('hasil-rencana').innerHTML = jenis ? htmlVonis(ramal(jenis), kapan) : '';
    $('btn-rencana-tutup').textContent = jenis ? 'Done' : setelahPulang ? 'Not sure yet' : 'Close';
  };
  tampil(rencanaAktif());
  pasangChipJenis($('isi-sheet'), (jenis) => {
    simpanPengaturan({ ...bacaPengaturan(), rencana: { tanggal: tgl, jenis } });
    // Kalau rencananya untuk hari ini dan sudah berangkat, labeli catatan hari ini juga
    const daftar = bacaCatatan();
    const c = daftar.find((x) => x.tanggal === tgl);
    if (c) { c.jenis = jenis; simpanCatatan(daftar); }
    tampil(jenis);
    tampilkanSemua();
  });
}

function sheetIsi() {
  const atur = bacaPengaturan();
  const odoNow = Math.max(odometerTerbaru(bacaCatatan()) ?? 0, ...bacaIsi().map((r) => r.odo)) || '';
  let cara = 'pom';
  bukaSheet(`
    <h1>⛽ Filled up</h1>
    <div class="pilih-jenis">
      <button type="button" class="chip on" data-cara="pom">⛽ Gas station</button>
      <button type="button" class="chip" data-cara="botol">🍶 Bottles (eceran)</button>
    </div>
    <label class="col">Odometer at the pump (km)
      <input type="number" inputmode="decimal" step="0.1" id="i-odo" value="${aman(odoNow)}">
    </label>
    <div id="cara-pom">
      <label class="col">Paid (Rp)
        <input type="number" inputmode="numeric" id="i-rp" placeholder="e.g. 50000">
      </label>
      <label class="col">Liters on the pump screen (optional, more exact)
        <input type="number" inputmode="decimal" step="0.01" id="i-liter" placeholder="e.g. 5.00">
      </label>
      <label class="cek"><input type="checkbox" id="i-full"> Filled it all the way (full tank)</label>
    </div>
    <div id="cara-botol" hidden>
      <label class="col">How many bottles
        <input type="number" inputmode="numeric" id="i-botol" value="1" min="1">
      </label>
      <label class="col">Paid (Rp, optional)
        <input type="number" inputmode="numeric" id="i-rp-botol">
      </label>
      <p class="hint">Counted as ~${fmtAngka1.format(atur.botol)} L a bottle, since bottles are rarely a full liter.</p>
    </div>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>`, false);

  document.querySelectorAll('[data-cara]').forEach((b) => (b.onclick = () => {
    cara = b.dataset.cara;
    document.querySelectorAll('[data-cara]').forEach((x) => x.classList.toggle('on', x === b));
    $('cara-pom').hidden = cara !== 'pom';
    $('cara-botol').hidden = cara !== 'botol';
  }));

  $('btn-simpan').onclick = () => {
    const salah = (t) => ($('err-sheet').textContent = t);
    const odo = parseFloat($('i-odo').value);
    if (!(odo >= 0)) return salah('Please enter the odometer.');
    let data;
    if (cara === 'pom') {
      const rp = parseFloat($('i-rp').value) || 0;
      const literLayar = parseFloat($('i-liter').value) || 0;
      const liter = literLayar || rp / atur.harga;
      if (!(liter > 0)) return salah('Please enter what you paid, or the liters on the pump.');
      if (liter > atur.tangki + 0.5) return salah(`That's more than your ${fmtAngka1.format(atur.tangki)} L tank. Please double-check.`);
      data = { liter, rp: rp || Math.round(liter * atur.harga), full: $('i-full').checked, botol: 0 };
    } else {
      const botol = parseInt($('i-botol').value, 10);
      if (!(botol > 0)) return salah('Please enter how many bottles.');
      data = { liter: botol * atur.botol, rp: parseFloat($('i-rp-botol').value) || 0, full: false, botol };
    }
    simpanIsi([...bacaIsi(), { id: buatId(), waktu: new Date().toISOString(), tanggal: tanggalLokal(), odo, ...data }]);
    tutupSheet();
    tampilkanSemua();
    toast(data.full ? 'Tank full ✓ Ride is tracking your fuel' : `Added ~${L(data.liter)} ✓`);
  };
}

/* =========================================================
   HARI BOLONG: km yang tidak tercatat dibagi ke hari-hari kosong
     Celah   = odometer berangkat − odometer pulang sebelumnya,
               dan ada tanggal kosong di antaranya
     Bobot   = rata-rata km hari yang sama (Senin, Selasa, …) 4 minggu terakhir
     km/l    = rata-rata km/l 10 catatan asli terakhir
   Hasilnya ditandai "estimasi" supaya beda dari data asli.
   ========================================================= */

function cariCelah() {
  const daftar = bacaCatatan();
  const lewati = bacaPengaturan().celahLewati || [];
  for (let i = daftar.length - 1; i > 0; i--) {
    const dari = daftar[i - 1], ke = daftar[i];
    if (dari.odoSore == null) continue;
    const kmCelah = ke.odoPagi - dari.odoSore;
    if (kmCelah < 1 || lewati.includes(ke.id)) continue;
    const tanggal = [];
    const d = keDate(dari.tanggal); d.setDate(d.getDate() + 1);
    while (tanggalLokal(d) < ke.tanggal) { tanggal.push(tanggalLokal(d)); d.setDate(d.getDate() + 1); }
    if (tanggal.length) return { dari, ke, km: kmCelah, tanggal };
  }
  return null;
}

function lewatiCelah(celah) {
  const atur = bacaPengaturan();
  simpanPengaturan({ ...atur, celahLewati: [...(atur.celahLewati || []), celah.ke.id] });
  tampilkanSemua();
}

// Bagi km celah ke tiap tanggal kosong sesuai kebiasaan per hari
function bagiCelah(celah) {
  const daftar = bacaCatatan();
  const asli = daftar.filter((c) => hitung(c) && !c.estimasi);
  const batas = new Date(); batas.setDate(batas.getDate() - 28);
  const perHari = Array.from({ length: 7 }, () => []);
  for (const c of asli) if (keDate(c.tanggal) >= batas) perHari[keDate(c.tanggal).getDay()].push(hitung(c).jarak);
  const semua = asli.length ? asli.reduce((t, c) => t + hitung(c).jarak, 0) / asli.length : 1;
  const bobot = celah.tanggal.map((t) => {
    const x = perHari[keDate(t).getDay()];
    return Math.max(0.1, x.length ? x.reduce((a, b) => a + b, 0) / x.length : semua);
  });
  const total = bobot.reduce((a, b) => a + b, 0);
  let sisa = celah.km;
  return celah.tanggal.map((t, i) => {
    const kmHari = i === celah.tanggal.length - 1 ? sisa : Math.round((celah.km * bobot[i]) / total * 10) / 10;
    sisa = Math.round((sisa - kmHari) * 10) / 10;
    return { tanggal: t, km: kmHari };
  });
}

function sheetCelah() {
  const celah = cariCelah();
  if (!celah) return;
  const bagian = bagiCelah(celah);
  const kml = kmlRata(bacaCatatan());
  const harga = bacaPengaturan().harga;
  const totalRp = (celah.km / kml) * harga;
  bukaSheet(`
    <h1>🧩 Fill in missed days</h1>
    <p class="hint">Your odometer went from <b>${fmtAngka1.format(celah.dari.odoSore)}</b> to <b>${fmtAngka1.format(celah.ke.odoPagi)}</b> km with no log in between.
      Ride can spread these <b>${fmtAngka0.format(celah.km)} km</b> over the missed days, following how much you usually ride on each day of the week.</p>
    <div class="card" style="margin:12px 0">
      ${bagian.map((b) => `<div class="baris-info"><span>${aman(tglPendek(b.tanggal))}</span><b>${km(b.km)} · ${rupiah((b.km / kml) * harga)}</b></div>`).join('')}
    </div>
    <p class="hint">At your usual ${fmtAngka1.format(kml)} km/l, about <b>${rupiah(totalRp)}</b> in total. These days are marked <b>≈ Estimated</b>, and you can edit any of them in History.</p>
    <button class="btn big primary" id="btn-simpan">Fill ${bagian.length} day${bagian.length > 1 ? 's' : ''}</button>
    <button class="btn ghost" id="btn-lewati">Skip</button>`, false);
  $('btn-simpan').onclick = () => {
    const daftar = bacaCatatan();
    let odo = celah.dari.odoSore;
    for (const b of bagian) {
      if (b.km <= 0) continue;
      const sore = Math.round((odo + b.km) * 10) / 10;
      daftar.push({ id: buatId(), tanggal: b.tanggal, odoPagi: odo, odoSore: sore, kml: Math.round(kml * 10) / 10, harga, catatan: '', jenis: null, estimasi: true });
      odo = sore;
    }
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast(`Filled ${bagian.length} day${bagian.length > 1 ? 's' : ''} ✓`);
  };
  $('btn-lewati').onclick = () => { tutupSheet(); lewatiCelah(celah); };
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

// Rata-rata per jenis perjalanan (semua data)
function tampilkanPerJenis() {
  const daftar = bacaCatatan().filter((c) => hitung(c));
  const baris = JENIS.map(([kode]) => {
    const isi = daftar.filter((c) => c.jenis === kode);
    if (!isi.length) return '';
    const r = ringkas(isi);
    return `
      <div class="baris-info jenis-baris">
        <span>${namaJenis(kode)}<small>${r.hari}× · ~${fmtAngka0.format(r.jarak / r.hari)} km</small></span>
        <b>${rupiah(r.rata)}<small>${L(r.liter / r.hari)}</small></b>
      </div>`;
  }).join('');
  $('per-jenis').innerHTML = baris || `<p class="hint" style="margin:0">Pick a ride type when you log, and the averages show up here.</p>`;
}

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
            ${c.jenis ? `<span class="meta jenis">${namaJenis(c.jenis)}</span>` : ''}
            ${c.estimasi ? `<span class="meta estimasi">≈ Estimated</span>` : ''}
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
    <label class="col">Ride type</label>
    ${htmlChipJenis(c?.jenis)}
    <label class="col">Note (optional)<input type="text" id="e-catatan" maxlength="80" value="${aman(c?.catatan ?? '')}"></label>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Save</button>
    ${c ? `<button class="btn danger" id="btn-hapus">Delete this log</button>` : ''}`, false);
  let jenis = c?.jenis || null;
  pasangChipJenis($('isi-sheet'), (j) => (jenis = j), true);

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
    const data = { tanggal, odoPagi: pagi, odoSore: sore, kml, harga, catatan: $('e-catatan').value.trim(), jenis };
    if (c) {
      const sama = c.odoPagi === pagi && c.odoSore === sore && c.kml === kml;
      Object.assign(daftar.find((x) => x.id === id), data, { estimasi: !!c.estimasi && sama });
    }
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
  $('input-tangki').value = atur.tangki;
  $('input-cadangan').value = atur.cadangan;
  $('input-botol').value = atur.botol;
  tampilkanDaftarIsi();
}

function tampilkanDaftarIsi() {
  const isi = bacaIsi().slice().reverse().slice(0, 12);
  const b = statusBensin();
  let kal = '';
  if (b && b.nKalibrasi) {
    const beda = Math.round((b.faktor - 1) * 100);
    kal = `<p class="hint">Trip meter check (${b.nKalibrasi} full tank${b.nKalibrasi > 1 ? 's' : ''}): ${
      Math.abs(beda) < 3 ? 'your trip meter is spot on 👌'
        : beda > 0 ? `your bike actually uses ~${beda}% more than the trip meter says. Ride already adjusts for it.`
          : `your bike actually uses ~${-beda}% less than the trip meter says. Ride already adjusts for it.`}</p>`;
  } else if (b) {
    kal = `<p class="hint">After your next full tank, Ride checks how accurate your trip meter's km/l is.</p>`;
  }
  $('daftar-isi').innerHTML = (isi.length ? isi.map((r) => `
    <div class="isi-item">
      <span><b>${aman(tglPendek(r.tanggal))}</b>
        <span class="meta">${r.botol ? `🍶 ${r.botol} bottle${r.botol > 1 ? 's' : ''}` : r.full ? '⛽ Full tank' : '⛽ Top-up'} · ${L(r.liter)} · ${fmtAngka0.format(r.odo)} km</span></span>
      <span class="kanan">${r.rp ? `<b>${rupiah(r.rp)}</b>` : ''}<button class="hapus-isi" data-hapus-isi="${aman(r.id)}" aria-label="Delete">✕</button></span>
    </div>`).join('') : `<p class="hint" style="margin-top:0">No fill-ups yet.</p>`) + kal;
  $('daftar-isi').querySelectorAll('[data-hapus-isi]').forEach((btn) => (btn.onclick = () => {
    if (!confirm('Delete this fill-up?')) return;
    simpanIsi(bacaIsi().filter((r) => r.id !== btn.dataset.hapusIsi));
    tampilkanSemua();
    toast('Fill-up deleted');
  }));
}
$('tombol-isi').onclick = sheetIsi;

$('simpan-atur').onclick = () => {
  const harga = parseFloat($('input-harga').value);
  const interval = parseFloat($('input-interval-oli').value);
  const odoTeks = $('input-odo-oli').value.trim();
  const odo = odoTeks ? parseFloat(odoTeks) : null;
  const err = $('err-atur');
  if (!(harga > 0)) return (err.textContent = 'The price must be more than 0.');
  if (!(interval >= 100)) return (err.textContent = 'The oil interval must be at least 100 km.');
  if (odoTeks && !(odo >= 0)) return (err.textContent = "That oil odometer doesn't look right.");
  const tangki = parseFloat($('input-tangki').value);
  const cadangan = parseFloat($('input-cadangan').value);
  const botol = parseFloat($('input-botol').value);
  if (!(tangki >= 1 && tangki <= 30)) return (err.textContent = 'The tank size should be between 1 and 30 L.');
  if (!(cadangan >= 0 && cadangan < tangki)) return (err.textContent = 'The reserve should be less than the tank size.');
  if (!(botol > 0 && botol <= 2)) return (err.textContent = 'One bottle should be between 0 and 2 L.');
  err.textContent = '';
  simpanPengaturan({ ...bacaPengaturan(), harga, intervalOli: interval, odoOli: odo, tangki, cadangan, botol });
  tampilkanSemua();
  toast('Saved ✓');
};

// Ekspor cadangan: di iPhone muncul menu Share (Save to Files / kirim ke WhatsApp)
$('tombol-ekspor').onclick = async () => {
  const isi = JSON.stringify({ versi: 2, dibuat: new Date().toISOString(), pengaturan: bacaPengaturan(), catatan: bacaCatatan(), isi: bacaIsi() }, null, 2);
  const namaFile = `ride-backup-${tanggalLokal()}.json`;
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
    if (Array.isArray(data.isi)) simpanIsi(data.isi);
    isiLabelAwal(true);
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
  tampilkanBensin();
  tampilkanOli();
  tampilkanGrafik();
  tampilkanPerJenis();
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
