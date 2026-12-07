# 🎂 The Birthday Quest

Game RPG pixel tentang petualangan ulang tahun Yaffi. Ada 3 dunia, 5 level, dan 4 ending.
Bisa dimainkan langsung di browser laptop atau HP.

## Cara main
- **Laptop:** WASD atau tombol panah untuk jalan, **Spasi/Enter** untuk ngobrol, **Esc/M** untuk menu.
- **HP:** tombol arah di kiri bawah, tombol **A** untuk ngobrol, tombol ☰ untuk menu. Paling enak kalau HP dimiringkan.

## Isi folder
| File | Fungsinya |
|---|---|
| `index.html` | Halaman utama game |
| `js/config.js` | **Pesan ulang tahun dari Jisha** (gampang diubah) |
| `js/story.js` | Semua dialog, misi, dan ending |
| `js/maps.js` | Peta 3 dunia dan isi rumah-rumah |
| `js/engine.js` | Mesin game (gerak, tabrakan, save) |
| `js/art.js` | Gambar tile, bangunan, dan benda |
| `js/audio.js` | Musik dan efek suara |
| `assets/sprites/` | Gambar karakter |

## Bahasa
Semua teks di dalam game pakai bahasa Inggris.

## Mengubah pesan di akhir game
Buka `js/config.js`, ganti kalimat di dalam tanda kutip `"..."`. Jangan hapus tanda kutip dan komanya.

## Cara 4 ending
1. **Birthday Ending:** tamatkan cerita utama.
2. **Legendary Ending:** selesaikan 4 misi sampingan (bunga kafe, remote Papa, topi Uncle Ujang, sel energi Farhan).
3. **Chaotic Ending:** pilih jawaban konyol minimal 3 kali.
4. **Secret Ending:** temukan 3 Bintang Rahasia (1 di tiap dunia) dan elus Cela minimal 3 kali.

Setelah ending, pilih **Lanjutkan** di menu utama untuk mengejar ending lain.
