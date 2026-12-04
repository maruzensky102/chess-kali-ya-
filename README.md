# chess-kali-ya-
Catur

Game catur lengkap yang berjalan di browser, ditulis dengan HTML, CSS, dan JavaScript murni (tanpa framework dan tanpa dependensi).

Fitur
Semua aturan resmi: rokade, en passant, promosi pion, skak, skakmat, stalemate, aturan 50 langkah, dan bidak tidak cukup untuk skakmat
Main melawan komputer (3 tingkat) atau berdua di satu perangkat
Sorotan langkah legal, langkah terakhir, dan raja yang sedang skak
Batalkan langkah, putar papan, daftar langkah, dan bidak yang sudah dimakan
Bisa dimainkan dengan keyboard (Tab untuk masuk papan, tombol panah untuk berpindah, Enter/Spasi untuk memilih)
Responsif untuk layar ponsel
Menjalankan

Buka index.html di browser. Tidak perlu instalasi apa pun.

Atau jalankan server lokal:

bash
python3 -m http.server 8000
# lalu buka http://localhost:8000
Struktur proyek
chess-game/
├── index.html      # Halaman utama
├── style.css       # Tampilan
├── engine.js       # Aturan catur + AI (tanpa DOM, bisa dipakai di Node.js)
├── script.js       # Antarmuka: papan, klik, promosi, kontrol
└── tests/
    └── perft.js    # Tes kebenaran aturan
Tes

Mesin catur diverifikasi dengan perft, yaitu menghitung seluruh posisi yang bisa dicapai lalu membandingkannya dengan angka referensi yang sudah baku:

bash
node tests/perft.js
Unggah ke GitHub
bash
cd chess-game
git init
git add .
git commit -m "Game catur pertama"
git branch -M main
git remote add origin https://github.com/USERNAME/NAMA-REPO.git
git push -u origin main

Ganti USERNAME dan NAMA-REPO dengan milik Anda (buat dulu repositori kosong di github.com).

Supaya bisa dimainkan online (GitHub Pages)
Buka repositori di GitHub, lalu Settings → Pages.
Pada Build and deployment, pilih Deploy from a branch.
Pilih branch main dan folder / (root), lalu Save.
Setelah beberapa menit, game bisa dibuka di https://USERNAME.github.io/NAMA-REPO/.
Cara kerja AI

Komputer memakai algoritma minimax dengan alpha-beta pruning. Nilai posisi dihitung dari material dan sedikit bonus untuk bidak yang menguasai tengah papan. Tingkat Mudah melihat 1 langkah ke depan dengan sedikit acak, Sedang 2 langkah, dan Sulit 3 langkah.

Batasan saat ini
Aturan pengulangan posisi tiga kali (threefold repetition) belum ada
Notasi langkah berupa versi ringkas dari SAN (tanpa pembeda saat dua bidak sejenis bisa menuju kotak yang sama)
Ide pengembangan
Jam catur (timer)
Simpan dan muat permainan (FEN/PGN)
AI yang lebih kuat (iterative deepening, tabel posisi bidak)
Main online dua pemain
