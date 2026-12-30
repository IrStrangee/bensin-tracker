# Ride

(Dulu bernama *Bensin Kantor*. Nama repo tetap `bensin-tracker` supaya alamat aplikasinya tidak berubah.)

Aplikasi sederhana untuk menghitung **biaya bensin Pertalite** perjalanan ke kantor setiap hari.
Dibuat sebagai PWA (Progressive Web App), jadi bisa dipasang di Home Screen iPhone seperti aplikasi biasa.
Gaya tampilan dan bahasanya (Inggris) mengikuti aplikasi Focus. Tema bawaan: Rosé (bisa diganti di tab You: Peach, Ocean, Lavender, Rosé, Nord, Forest). Angka tetap format Indonesia.

## Cara pakai harian

1. **Pagi, sebelum berangkat:** buka aplikasi, ketuk **🌅 Heading out**, isi odometer, lalu **Save**.
2. **Sore, setelah sampai rumah:** ketuk **🌇 Back home**, isi odometer dan angka **km/l** dari layar trip motor, lalu **Save**.
3. Biaya hari ini langsung dihitung:

```
jarak  = odometer pulang − odometer berangkat
liter  = jarak ÷ km/l
biaya  = liter × harga Pertalite (default Rp10.000/liter)
```

## Fitur

- **Today:** ring umur oli (sisa km sampai ganti oli), biaya hari ini dan bulan ini, tombol besar *Heading out / Back home* yang membuka jendela dari bawah (perkiraan biaya langsung muncul saat mengetik).
- **Stats:** grafik batang biaya per hari, bisa pindah bulan. Ketuk batang untuk melihat detail.
- **History:** semua catatan per bulan. Ketuk satu catatan untuk edit/hapus, atau **+ Add** untuk mengisi hari yang terlewat.
- **Pengingat ganti oli:** memperkirakan tanggal motor menyentuh jadwal ganti oli (default tiap 2.000 km) dari rata-rata km per hari dalam 30 hari terakhir. Muncul peringatan kuning kalau tinggal ≤3 hari, merah kalau sudah lewat. Ada tombol **Add to Calendar** (alarm 3 hari sebelum dan di hari H) dan **Oil changed**.
- **Sisa bensin:** catat isi bensin (**Filled up**: nominal/liter di pom, atau botol eceran ≈0,8 L). Sejak full tank terakhir (tangki PCX 150 = 8 L), Ride menghitung sisa bensin dari km ÷ km/l harian, dan memperkirakan tanggal harus isi lagi (*Fill up by …*): hari pertama dari rencana yang dipilih, hari berikutnya dari kebiasaan per hari (Senin, Selasa, …) 4 minggu terakhir. Tiap dua kali full tank, Ride mencocokkan trip meter dengan liter yang benar-benar masuk dan menyesuaikan sendiri.
- **Cukup nggak buat besok?** Setelah *Back home*, Ride bertanya *Where to tomorrow?* (Office, Office + hangout, KRL station, KRL + hangout, Weekend trip, Weekend chill, Day off). Kebutuhan bensin ditebak dari rata-rata km jenis itu, lalu muncul ✅ *You're good*, ⚠️ *Cutting it close* (sisa < 1 L), atau ⛽ *Fill up first*. Muncul lagi pagi hari di *Heading out*.
- **Hari bolong:** kalau odometer berangkat lebih tinggi dari odometer pulang terakhir dan ada tanggal kosong di antaranya, Ride menawarkan *Fill in*: km yang hilang dibagi ke hari-hari kosong sesuai kebiasaan per hari (Senin, Selasa, …) dengan km/l rata-rata, dan ditandai *≈ Estimated*.
- **Stats → By ride type:** rata-rata km, liter dan biaya per jenis perjalanan.
- **You:** pilih tema, ubah harga Pertalite, interval dan odometer ganti oli terakhir, simpan dan pulihkan file cadangan.
- Bisa dibuka tanpa internet, dan otomatis ikut mode gelap iPhone.

> ⚠️ Data tersimpan **di HP kamu saja** (localStorage). Rutin buat cadangan di tab **You → Save a backup**.

## Isi folder

| File | Fungsinya |
|------|-----------|
| `index.html` | Kerangka halaman (struktur tampilan) |
| `style.css` | Warna, ukuran, dan tata letak |
| `app.js` | Logika: simpan data, hitung biaya, gambar grafik |
| `manifest.json` | Info supaya bisa dipasang sebagai aplikasi |
| `sw.js` | Service worker, supaya bisa dibuka offline |
| `icons/` | Ikon aplikasi (`icon.svg` sumbernya) |

## Mencoba di komputer

```bash
python3 -m http.server 8000
```

Lalu buka `http://localhost:8000` di browser.

## Mengubah kode

Setiap kali mengubah file, naikkan nomor `VERSI` di `sw.js` (misal `bensin-v1` → `bensin-v2`) supaya HP mengambil versi terbaru.
