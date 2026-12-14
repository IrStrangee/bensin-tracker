/* =========================================================
   Bensin — tracker biaya Pertalite perjalanan ke kantor
   Semua data disimpan di localStorage (memori browser di HP).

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
  const awal = { harga: HARGA_AWAL, intervalOli: INTERVAL_OLI_AWAL, odoOli: null };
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

/* ---------- Alat bantu ---------- */

// Tanggal lokal "YYYY-MM-DD" (bukan UTC, supaya tidak geser hari)
function tanggalLokal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function keDate(teks) {
  const [y, m, d] = teks.split('-').map(Number);
  return new Date(y, m - 1, d);
}

const fmtRupiah = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const fmtAngka0 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });
const fmtAngka1 = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const fmtAngka2 = new Intl.NumberFormat('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const rupiah = (n) => fmtRupiah.format(Math.round(n));
const angkaRp = (n) => fmtAngka0.format(Math.round(n));   // tanpa "Rp", untuk kartu kecil
const km = (n) => `${fmtAngka1.format(n)} km`;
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
function bukaSheet(html) {
  $('isi-sheet').innerHTML = html;
  ov.classList.add('show');
  const pertama = ov.querySelector('input');
  if (pertama) setTimeout(() => pertama.focus(), 300);
}
function tutupSheet() { ov.classList.remove('show'); }
ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-tutup]')) tutupSheet(); });

/* =========================================================
   TAB 1: HARI INI
   ========================================================= */

function tampilkanHariIni() {
  const hariIni = tanggalLokal();
  const daftar = bacaCatatan();
  const catatan = daftar.find((c) => c.tanggal === hariIni);
  const h = catatan && hitung(catatan);

  const jam = new Date().getHours();
  $('sapaan').textContent = jam < 11 ? 'Selamat pagi 👋' : jam < 15 ? 'Selamat siang 👋' : jam < 19 ? 'Selamat sore 👋' : 'Selamat malam 👋';
  $('label-tanggal').textContent = new Date().toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' });

  // Kartu statistik
  const r = ringkas(daftar.filter((c) => c.tanggal.startsWith(hariIni.slice(0, 7))));
  $('stat-hari').textContent = h ? angkaRp(h.biaya) : '–';
  $('stat-bulan').textContent = angkaRp(r.biaya);
  $('stat-ngantor').textContent = r.hari;
  $('bulan-km').textContent = km(r.jarak);
  $('bulan-liter').textContent = `${fmtAngka2.format(r.liter)} liter`;
  $('bulan-rata').textContent = r.hari ? rupiah(r.rata) : '–';
  $('bulan-kml').textContent = r.hari ? `${fmtAngka1.format(r.kml)} km/l` : '–';

  // Tombol utama sesuai kondisi
  const aksi = $('aksi-hari-ini');
  if (!catatan) {
    aksi.innerHTML = `<button class="btn big primary" id="btn-aksi">🌅 Catat berangkat</button>`;
    $('btn-aksi').onclick = sheetBerangkat;
  } else if (!h) {
    aksi.innerHTML = `
      <button class="btn big primary" id="btn-aksi">🌇 Catat pulang</button>
      <p class="hint center">Berangkat di odometer <b>${fmtAngka1.format(catatan.odoPagi)}</b> km</p>`;
    $('btn-aksi').onclick = () => sheetPulang(catatan.id);
  } else {
    aksi.innerHTML = `
      <div class="card selesai">
        <div class="centang">✓</div>
        <div><b>Catatan hari ini lengkap</b>
          <span class="meta">${km(h.jarak)} · ${fmtAngka2.format(h.liter)} liter · ${fmtAngka1.format(catatan.kml)} km/l</span></div>
      </div>
      <button class="btn ghost" id="btn-aksi">Edit catatan hari ini</button>`;
    $('btn-aksi').onclick = () => sheetEdit(catatan.id);
  }
}

function sheetBerangkat() {
  const terakhir = [...bacaCatatan()].reverse().find((c) => c.odoSore != null);
  bukaSheet(`
    <h1>🌅 Berangkat</h1>
    <label class="col">Odometer saat berangkat (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-pagi" value="${aman(terakhir ? terakhir.odoSore : '')}" placeholder="contoh: 48123">
    </label>
    ${terakhir ? `<p class="hint">Terisi dari odometer pulang terakhir. Ubah kalau beda.</p>` : ''}
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Simpan berangkat</button>`);
  $('btn-simpan').onclick = () => {
    const pagi = parseFloat($('in-pagi').value);
    if (!(pagi >= 0)) return ($('err-sheet').textContent = 'Isi angka odometer dulu.');
    const daftar = bacaCatatan();
    daftar.push({ id: buatId(), tanggal: tanggalLokal(), odoPagi: pagi, odoSore: null, kml: null, harga: bacaPengaturan().harga, catatan: '' });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast('Hati-hati di jalan 🏍️');
  };
}

function sheetPulang(id) {
  const c = bacaCatatan().find((x) => x.id === id);
  bukaSheet(`
    <h1>🌇 Pulang</h1>
    <p class="hint">Berangkat di odometer <b>${fmtAngka1.format(c.odoPagi)}</b> km</p>
    <label class="col">Odometer saat sampai rumah (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-sore" placeholder="contoh: ${aman(Math.round(c.odoPagi + 30))}">
    </label>
    <label class="col">Konsumsi di layar trip (km/l)
      <input type="number" inputmode="decimal" step="0.1" id="in-kml" placeholder="contoh: 45">
    </label>
    <div class="perkiraan" id="perkiraan"></div>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Simpan pulang</button>
    <button class="btn ghost" id="btn-ubah">Ubah odometer berangkat</button>`);

  // Perkiraan biaya langsung muncul saat mengetik
  const perbarui = () => {
    const h = hitung({ ...c, odoSore: parseFloat($('in-sore').value), kml: parseFloat($('in-kml').value) });
    $('perkiraan').innerHTML = h && h.jarak > 0 && isFinite(h.biaya) ? `${km(h.jarak)} · ${fmtAngka2.format(h.liter)} liter<br><b>${rupiah(h.biaya)}</b>` : '';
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
    toast(`Tercatat: ${rupiah(hitung({ ...c, odoSore: sore, kml }).biaya)} hari ini`);
  };
  $('btn-ubah').onclick = () => sheetEdit(id);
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
    $('oli-label').textContent = 'belum diatur';
    $('oli-next').textContent = 'Isi odometer ganti oli terakhir di tab Atur';
    $('oli-peringatan').innerHTML = '';
    $('oli-kartu').innerHTML = `<p class="hint" style="margin:0">Belum diatur.</p>`;
    return;
  }

  const persen = Math.min(1, Math.max(0, s.terpakai / s.atur.intervalOli));
  ring.style.strokeDashoffset = keliling * (1 - persen);
  ring.setAttribute('class', `ring-fg ${s.level}`);
  $('oli-angka').className = `days ${s.level}`;
  $('oli-angka').textContent = s.level === 'lewat' ? `+${fmtAngka0.format(-s.sisa)}` : fmtAngka0.format(s.sisa);
  $('oli-label').textContent = s.level === 'lewat' ? 'km lewat jadwal' : 'km lagi ganti oli';

  const tglTeks = s.tanggal ? s.tanggal.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) : null;
  $('oli-next').innerHTML = s.level === 'lewat'
    ? `Jadwal ganti oli di <b>${km(s.target)}</b> sudah lewat`
    : tglTeks ? `Perkiraan ganti oli <b>${tglTeks}</b>` : 'Perkiraan tanggal muncul setelah ada catatan 3 hari';

  // Kartu peringatan di atas tombol utama
  if (s.level === 'aman') {
    $('oli-peringatan').innerHTML = '';
  } else {
    const hari = Math.ceil(s.hariLagi);
    $('oli-peringatan').innerHTML = `
      <div class="card peringatan ${s.level}">
        <h3>${s.level === 'lewat' ? '⚠️ Sudah waktunya ganti oli!' : '🛢️ Segera ganti oli'}</h3>
        <p>${s.level === 'lewat'
          ? `Sudah lewat <b>${fmtAngka0.format(-s.sisa)} km</b> dari jadwal.`
          : `Sisa <b>${fmtAngka0.format(s.sisa)} km</b>, diperkirakan tercapai ${hari <= 1 ? '<b>besok</b>' : `dalam <b>${hari} hari</b>`}.`}</p>
        <div class="btn-baris">
          ${s.tanggal ? `<button class="btn" data-kalender>📅 Kalender</button>` : ''}
          <button class="btn primary" data-sudah-oli>Sudah ganti oli</button>
        </div>
      </div>`;
  }

  // Kartu detail oli di bawah
  $('oli-kartu').innerHTML = `
    <div class="baris-info"><span>Ganti terakhir</span><b>${km(s.atur.odoOli)}</b></div>
    <div class="baris-info"><span>Jadwal berikutnya</span><b>${km(s.target)}</b></div>
    <div class="baris-info"><span>Sudah dipakai</span><b>${km(Math.max(0, s.terpakai))} dari ${fmtAngka0.format(s.atur.intervalOli)}</b></div>
    <div class="baris-info"><span>Rata-rata pemakaian</span><b>${s.laju ? `${fmtAngka1.format(s.laju)} km/hari` : '–'}</b></div>
    <div class="btn-baris" style="margin-top:12px">
      ${s.tanggal ? `<button class="btn" data-kalender>📅 Kalender</button>` : ''}
      <button class="btn" data-sudah-oli>🛢️ Sudah ganti oli</button>
    </div>`;

  document.querySelectorAll('[data-kalender]').forEach((b) => (b.onclick = () => unduhKalenderOli(s)));
  document.querySelectorAll('[data-sudah-oli]').forEach((b) => (b.onclick = () => sheetGantiOli(s.odoNow)));
}

function sheetGantiOli(odoSaran) {
  bukaSheet(`
    <h1>🛢️ Ganti oli</h1>
    <label class="col">Ganti oli di odometer (km)
      <input type="number" inputmode="decimal" step="0.1" id="in-oli" value="${aman(odoSaran ?? '')}">
    </label>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Simpan</button>`);
  $('btn-simpan').onclick = () => {
    const odo = parseFloat($('in-oli').value);
    if (!(odo >= 0)) return ($('err-sheet').textContent = 'Angka odometer tidak valid.');
    simpanPengaturan({ ...bacaPengaturan(), odoOli: odo, tglOli: tanggalLokal() });
    tutupSheet();
    tampilkanSemua();
    toast(`Ganti oli berikutnya di ${km(odo + bacaPengaturan().intervalOli)}`);
  };
}

// File .ics untuk Kalender iPhone: acara sepanjang hari di tanggal perkiraan,
// alarm 3 hari sebelumnya (07.00) dan di hari H (07.00).
function unduhKalenderOli(s) {
  const tgl = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  const besok = new Date(s.tanggal); besok.setDate(besok.getDate() + 1);
  const sekarang = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Bensin//ID', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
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
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  a.download = 'ganti-oli.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

/* =========================================================
   TAB 2: GRAFIK (batang biaya per hari dalam satu bulan)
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
  $('grafik-rata').textContent = r.hari ? angkaRp(r.rata) : '–';

  const wadah = $('grafik');
  if (!r.hari) {
    wadah.innerHTML = `<p class="empty-msg">Belum ada data lengkap di bulan ini.</p>`;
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

  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik biaya bensin per hari, ${namaBulan(y, m)}">`;
  for (let v = 0; v <= puncak + 0.001; v += langkah) {
    const yy = yDari(v);
    svg += `<line class="grid" x1="${kiri}" x2="${W - 4}" y1="${yy}" y2="${yy}"/>`;
    svg += `<text class="teks-sumbu" x="${kiri - 6}" y="${yy + 3}" text-anchor="end">${v >= 1000 ? fmtAngka1.format(v / 1000) + 'rb' : v}</text>`;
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
        `${aman(namaHariPendek(p.tgl))}<br><b>${rupiah(p.h.biaya)}</b><br>${km(p.h.jarak)} · ${fmtAngka1.format(p.c.kml)} km/l`);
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
   TAB 3: RIWAYAT
   ========================================================= */

function tampilkanRiwayat() {
  const daftar = bacaCatatan().slice().reverse(); // terbaru di atas
  const wadah = $('daftar-riwayat');
  if (!daftar.length) {
    wadah.innerHTML = `<p class="empty-msg">Belum ada catatan. Mulai dari tab <b>Hari Ini</b>, atau ketuk <b>+ Tambah</b> untuk hari yang terlewat.</p>`;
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
          <span><b>${aman(namaHariPendek(c.tanggal))}</b>
            <span class="meta">${h ? `${km(h.jarak)} · ${fmtAngka1.format(c.kml)} km/l` : 'Belum diisi odometer pulang'}${c.catatan ? ' · ' + aman(c.catatan) : ''}</span>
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
    <h1>${c ? 'Edit catatan' : 'Tambah catatan'}</h1>
    <label class="col">Tanggal<input type="date" id="e-tanggal" value="${aman(c ? c.tanggal : tanggalLokal())}" max="${tanggalLokal()}"></label>
    <label class="col">Odometer berangkat (km)<input type="number" inputmode="decimal" step="0.1" id="e-pagi" value="${aman(c?.odoPagi ?? '')}"></label>
    <label class="col">Odometer pulang (km)<input type="number" inputmode="decimal" step="0.1" id="e-sore" value="${aman(c?.odoSore ?? '')}"></label>
    <label class="col">Konsumsi dari trip (km/l)<input type="number" inputmode="decimal" step="0.1" id="e-kml" value="${aman(c?.kml ?? '')}"></label>
    <label class="col">Harga per liter (Rp)<input type="number" inputmode="numeric" id="e-harga" value="${aman(c ? c.harga : bacaPengaturan().harga)}"></label>
    <label class="col">Catatan (opsional)<input type="text" id="e-catatan" maxlength="80" value="${aman(c?.catatan ?? '')}"></label>
    <p class="pesan-error" id="err-sheet"></p>
    <button class="btn big primary" id="btn-simpan">Simpan</button>
    ${c ? `<button class="btn danger" id="btn-hapus">Hapus catatan</button>` : ''}`);
  // fokus otomatis tidak perlu di form edit
  document.activeElement?.blur();

  $('btn-simpan').onclick = () => {
    const tanggal = $('e-tanggal').value;
    const pagi = parseFloat($('e-pagi').value);
    const soreTeks = $('e-sore').value.trim();
    const kmlTeks = $('e-kml').value.trim();
    const harga = parseFloat($('e-harga').value);
    const salah = (t) => ($('err-sheet').textContent = t);
    if (!tanggal) return salah('Pilih tanggal.');
    if (tanggal > tanggalLokal()) return salah('Tanggal tidak boleh di masa depan.');
    if (!(pagi >= 0)) return salah('Isi odometer berangkat.');
    if (!(harga > 0)) return salah('Isi harga per liter.');
    // Odometer pulang & km/l boleh kosong dua-duanya (belum pulang), tapi tidak salah satu
    let sore = null, kml = null;
    if (soreTeks || kmlTeks) {
      sore = parseFloat(soreTeks);
      kml = parseFloat(kmlTeks);
      const err = cekAngka(pagi, sore, kml);
      if (err) return salah(err);
    }
    const daftar = bacaCatatan();
    if (daftar.some((x) => x.tanggal === tanggal && x.id !== id)) return salah('Tanggal ini sudah punya catatan. Edit catatan yang itu saja.');
    const data = { tanggal, odoPagi: pagi, odoSore: sore, kml, harga, catatan: $('e-catatan').value.trim() };
    if (c) Object.assign(daftar.find((x) => x.id === id), data);
    else daftar.push({ id: buatId(), ...data });
    simpanCatatan(daftar);
    tutupSheet();
    tampilkanSemua();
    toast('Catatan disimpan');
  };
  if (c) $('btn-hapus').onclick = () => {
    if (!confirm('Hapus catatan ini?')) return;
    simpanCatatan(bacaCatatan().filter((x) => x.id !== id));
    tutupSheet();
    tampilkanSemua();
    toast('Catatan dihapus');
  };
}

/* =========================================================
   TAB 4: ATUR
   ========================================================= */

function tampilkanPengaturan() {
  const atur = bacaPengaturan();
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
  if (!(harga > 0)) return (err.textContent = 'Harga harus lebih dari 0.');
  if (!(interval >= 100)) return (err.textContent = 'Interval oli minimal 100 km.');
  if (odoTeks && !(odo >= 0)) return (err.textContent = 'Odometer oli tidak valid.');
  err.textContent = '';
  simpanPengaturan({ ...bacaPengaturan(), harga, intervalOli: interval, odoOli: odo });
  tampilkanSemua();
  toast('Pengaturan disimpan ✓');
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
    if (!confirm(`Pulihkan ${data.catatan.length} catatan? Data di HP ini akan diganti.`)) return;
    simpanCatatan(data.catatan);
    if (data.pengaturan) simpanPengaturan({ ...data.pengaturan, oliAwalTerisi: true });
    tampilkanSemua();
    toast('Data berhasil dipulihkan ✓');
  } catch {
    toast('File tidak bisa dibaca. Pastikan itu file cadangan dari aplikasi ini.', 4500);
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
