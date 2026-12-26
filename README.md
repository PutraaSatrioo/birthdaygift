# birthdaygift

Pengalaman web interaktif 3D bertema **Cosmic Galaxy Birthday & Merry Christmas** yang dibuat khusus oleh **Putra** untuk **Fredericha Imanuella (Nuel)** — lengkap dengan kado 3D interaktif, salju galaksi, pohon Natal partikel 3D yang berputar mengikuti irama musik, galeri 21 kenangan, surat cinta, serta fitur **"Make your wish this year"** dengan kamera selfie, upload foto ke Google Drive, dan penyimpanan harapan di Supabase.

---

## Struktur Proyek

| File | Fungsi |
| :--- | :--- |
| `index.html` | Halaman utama mobile-first (safe-area, modal surat, modal wish + kamera, lightbox) |
| `styles.css` | Styling cosmic galaxy glassmorphism, animasi, dan layout responsif HP & desktop |
| `config.js` | Konfigurasi nama penerima/pengirim, surat romantis Indonesia, dan 21 foto kenangan |
| `scene3d.js` | Canvas 3D galaksi nebula, salju jatuh, kado 3D, partikel teks, & pohon Natal 3D berputar |
| `audio.js` | Musik ambien interaktif + real-time ambiance level untuk sinkronisasi rotasi pohon Natal |
| `integrations.js` | Modul `window.GiftIntegrations` untuk Supabase (`birthday_wishes` + Storage) & Google Drive |
| `app.js` | Logika state, galeri orbit 3D, lightbox, alur Wish + Camera Selfie, dan kartu kenangan |
| `supabase_setup.sql` | Script SQL idempoten untuk membuat tabel `birthday_wishes`, RLS policy, & Storage policy |
| `foto/` | 21 foto kenangan terkompresi ringan (`photo-01.jpg` .. `photo-21.jpg`) |

---

## 1. Setup Supabase (1 Kali Jalankan)

Proyek Supabase yang terhubung:
- **Project URL**: `https://ymxclyktthufjgourztt.supabase.co`
- **Publishable Key**: sudah terpasang aman di `integrations.js` (`sb_publishable_...`).
- **Keamanan**: Secret key (`sb_secret_...`) **TIDAK** pernah disimpan di dalam kode frontend maupun repository GitHub.

### Status Saat Ini
- Storage bucket publik **`wishes`** (batas 5MB, `image/jpeg`, `image/png`, `image/webp`) sudah dibuat di proyek Supabase.
- Tabel **`public.birthday_wishes`** dan RLS policy Storage `wishes` perlu dibuat sekali lewat **Supabase SQL Editor**:

1. Buka [Supabase SQL Editor (`ymxclyktthufjgourztt`)](https://supabase.com/dashboard/project/ymxclyktthufjgourztt/sql/new).
2. Salin seluruh isi file [`supabase_setup.sql`](./supabase_setup.sql) lalu klik **Run**.
3. Selesai — situs statis GitHub Pages kini bisa membaca (`SELECT`) dan menyimpan (`INSERT`) harapan Nuel secara real-time.

> Sebelum SQL dijalankan (atau saat offline), aplikasi tetap berfungsi penuh dengan penyimpanan lokal (`localStorage`) sebagai cadangan otomatis.

---

## 2. Integrasi Google Drive (Dari Proyek `pixorabooth`)

Dari inspeksi proyek lokal `C:\Users\Putra\Documents\GitHub\pixorabooth`:
- `pixorabooth` mendukung dua metode upload Google Drive di `gdrive_uploader.py`:
  1. **Google Apps Script Web App (`GAS_WEBHOOK_URL`)** — publik dan aman dipanggil dari browser statis tanpa membocorkan kredensial OAuth.
  2. **OAuth 2.0 Python (`client_secret.json` / `token.json`)** — khusus backend server; **tidak boleh** diletakkan di situs statis GitHub Pages.
- Oleh karena itu, `integrations.js` menggunakan **Google Apps Script Web App URL** dan **Drive Folder ID** (`1UGrNGDPlzmXrKb9IHTIW5jhSZ_G0kbUC`) milik `pixorabooth` secara aman lewat request `POST` `text/plain` (bebas CORS preflight).
- **Alur Fallback Otomatis** (agar foto selalu tampil di kartu Wish + Photo):
  1. Unggah foto selfie ke Google Drive lewat Google Apps Script Web App `pixorabooth`.
  2. Jika webhook Drive hanya mengembalikan link folder atau sedang tidak terjangkau, foto otomatis dicadangkan ke Supabase Storage bucket `wishes`.
  3. Jika Storage belum aktif / perangkat offline, foto dikompresi ringan (`<= 720px` JPEG) sebagai data URL agar tetap langsung tampil bersama harapan Nuel.

Jika suatu saat ingin mengganti URL Apps Script atau Folder ID Drive dari console browser:
```js
window.GiftIntegrations.configureDrive({
  webhookUrl: "https://script.google.com/macros/s/.../exec",
  folderId: "ID_FOLDER_DRIVE_BARU"
});
```

---

## 3. Preview Lokal

Jalankan server statis sederhana dari folder proyek (kamera `getUserMedia` bekerja di `http://localhost` dan `https://`):

```powershell
cd C:\Users\Putra\Downloads\Gift
python -m http.server 8090
```

Lalu buka `http://localhost:8090` di browser.

---

## 4. Push & Update ke GitHub (`PutraaSatrioo/birthdaygift`)

### Push Pertama Kali (Inisialisasi Git)

```powershell
cd C:\Users\Putra\Downloads\Gift
git init
git branch -M main
git remote add origin https://github.com/PutraaSatrioo/birthdaygift.git
git add .
git status
git commit -m "Deploy cosmic galaxy birthday & Christmas gift for Nuel"
git push -u origin main
```

> Jika repository remote sudah memiliki commit awal (mis. README default), jalankan:
> ```powershell
> git pull origin main --allow-unrelated-histories
> git push -u origin main
> ```

### Update Perubahan Berikutnya

```powershell
cd C:\Users\Putra\Downloads\Gift
git add .
git commit -m "Update birthday gift"
git push
```

### Mengaktifkan GitHub Pages

1. Buka repository `https://github.com/PutraaSatrioo/birthdaygift` -> **Settings** -> **Pages**.
2. Pada **Build and deployment** -> **Source**, pilih **Deploy from a branch**.
3. Pilih branch **`main`** dan folder **`/ (root)`**, lalu klik **Save**.
4. Dalam 1-2 menit situs akan live di `https://putraasatrioo.github.io/birthdaygift/` (HTTPS aktif otomatis sehingga kamera selfie HP dapat langsung digunakan!).
