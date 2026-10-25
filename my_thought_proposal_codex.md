my thought.
Product Requirements Document (PRD) & Technical Implementation Blueprint
Tagline (sementara):a little space for everything on my mind.Versi dokumen:1.0 — 24 Oktober 2026Status:Siap dipakai sebagai brief implementasi Codex; pilihan teknis yang belum diputuskan ditandai sebagai default rekomendasi.Jenis produk:Website media sosial pribadi, satu pengguna, tertutup.

1. Ringkasan eksekutif
my thought.adalah aplikasi web personal yang menghadirkan pengalaman media sosial modern untuksatu orang saja. Pemilik dapat memposting teks, foto, dan video pendek ke satu feed kronologis, melanjutkan percakapan melalui replies, memberi likes, menyimpan bookmark dengan tag, dan mengembangkan gagasan melaluiMyBranches: relasi percabangan antarpemikiran yang dapat dijelajahi dalam tiga tampilan.
Konten bersifat privat: tidak ada pendaftaran publik, followers, aktivitas sosial antar-pengguna, feeds algoritmik, atau statistik engagement palsu. Aplikasi harus terasa ringan seperti X/Threads dengan bahasa visual modern-minimalist danLight Modesebagai tampilan awal. Penyimpanan draft otomatis dan keamanan konten adalah persyaratan inti.
Definition of success:Pemilik bisa login dengan aman di laptop atau HP, membuat postingan multimedia, menampilkan/membuka grid media, membuat cabang dengan pilihan visibilitas timeline, memakai tiga mode eksplorasi MyBranches, mencari konten, menyimpan bookmark bertag, dan melanjutkan draft antarperangkat tanpa kehilangan data.
2. Keputusan produk yang sudah disetujui
Area
Keputusan final
Nama dan gaya merek
my thought.(huruf kecil dan titik penutup)
Privasi
My Private Universe:hanya satu akun, konten hanya untuk pemilik
Pengalaman
Real Social Media Experience, bukan blog/dashboard
Timeline
Unified Timeline, kronologis terbalik; konten teks dan media tercampur
Editor
Quick Composerdengan tambahan blok sesuai kebutuhan
MyBranches
Cabang bertingkat, tetap merupakan postingan, bisa bercabang lagi
Visibilitas cabang
Manual:pilih tampil di feed atau hanya di MyBranches; bisa diubah kemudian
Tampilan MyBranches
Tree,Network, danConversation; bisa berpindah
Interaksi
Reply, Like, Bookmark, Branch; tanpa repost/quote sebagai fitur utama
Media
Lightweight Social: teks, foto, video pendek
Susunan media
Grid + Overlay; empat thumbnail maksimal di feed,+Nuntuk sisanya
Media Viewer
Immersive fullscreen, latar gelap, media tidak terpotong
Draft
Automatic Drafts/ autosave
Search
Simple Keyword Search, mencakup konten cabang tersembunyi dari feed
Bookmark
Tag-Based Bookmarks, banyak tag per postingan
Visual
Modern Minimalist
Tema
Light First, Dark Mode tersedia manual dan preferensi tersimpan
Navigasi
Adaptive:sidebar desktop, bottom nav HP, sidebar ikon tablet
Profil
Classic Social Profile; tidak menampilkan followers/following
Belum pernah diputuskan secara eksplisit:hosting online vs lokal, domain, foto profil asli, teks bio, batas upload numerik, fitur nostalgia/On This Day, dan detail backup terjadwal. Dokumen ini memberikan default untuk implementasi, bukan mengklaimnya sudah disepakati.
3. Tujuan, ruang lingkup, dan non-tujuan
3.1 Tujuan
Menciptakan ruang digital personal yang menyenangkan untuk dipakai setiap hari.
Menghadirkan pengalaman cepat untuk unggah pikiran spontan, tanpa menghilangkan opsi konten kaya blok.
Merekam evolusi pemikiran melalui MyBranches tanpa mengacaukan timeline.
Menjaga konten privat, aman, dapat dibackup dan diekspor.
Memberikan pengalaman konsisten di desktop, tablet, dan HP.
3.2 Non-tujuan untuk v1
Sistem multiakun, pendaftaran terbuka, social graph, follow, DM, komentar dari orang lain.
Repost, quote post, engagement ranking, trending, algoritma rekomendasi, notifikasi buatan.
Streaming video panjang, hosting film, penyimpanan dokumen tak terbatas.
Pencarian semantik/AI, analitik psikologis, dashboard statistik.
Memories / On This Day / Calendar Archive (masih belum diputuskan).
Aplikasi native Android/iOS; website responsif adalah prioritas. PWA instalabel opsional setelah MVP.
4. Information architecture / halaman
Route usulan:
Route
Halaman
Fungsi
/login
Sign in
Login pemilik, tanpa sign-up publik
/atau/home
Home
Unified Timeline dan Quick Composer
/post/[id]
Post Detail
Teks, media, replies, konteks dan shortcut Branch
/branches
MyBranches
Daftar root posts / pencarian cabang
/branches/[rootId]
Branch Explorer
Tree / Network / Conversation View
/explore
Search
Input kata kunci, hasil posts & branches
/bookmarks
Bookmarks
Daftar tersimpan dan filter tag
/profile
Classic Profile
Header, avatar, nama,@username, bio, tab Posts/Replies/Media/Likes
/drafts
Drafts
Daftar draft & resume
/settings
Settings
Appearance, profile, session, data, backups, media quota
Navigasi desktop:sidebar Home, MyBranches, Explore, Bookmarks, Profile, Settings, tombol Post.Navigasi mobile:bar bawah Home, MyBranches, Explore, Bookmarks, Profile; Settings dari Profile; floating Create Post.Tablet:sidebar ikon ringkas. Modal media fullscreen ditampilkan di atas konteks halaman.
5. Aturan pengalaman pengguna & UX
5.1 Timeline
Urutan defaultpublished_at DESC, pagination/cursor, bukan ranking engagement.
Entri feed: post biasa + cabang denganshow_in_feed=true.
Cabangshow_in_feed=falsetidakmuncul sebagai entri feed, tetapi tetap tersedia di MyBranches, Search, detail postingan terkait, dan bookmark.
Feed tidak memuat semua anak cabang otomatis. Badge/tautan branch menunjukkan jumlah cabang terkait (hitung tanpa kebocoran, karena semua tetap akun sendiri).
Render ringkas dengan whitespace nyaman, garis pemisah halus, avatar/nama/tanggal, konten, grid media, ikon aksi.
Scroll posisi dipertahankan saat kembali dari detail/media viewer.
Tidak ada iklan atau rekomendasi pihak ketiga.
5.2 Quick Composer + block content
Ketuk composer sederhana bertuliskanWhat's on your mind?untuk mulai menulis.
Teks bebas panjang, tanpa batas karakter arbitrer; server tetap menetapkan batas payload masuk akal untuk keamanan.
Tombol+menambahkan blok; MVP: paragraf, heading, quote, list/checklist ringan, image grid, video, divider, linked post/branch.
Blok disimpan sebagai struktur JSON tervalidasi (versi skema + ID blok stabil), bukan HTML tidak tersanitasi.
Edit ulang post mempertahankan urutan blok.
Tombol Post menayangkan konten; autosave berjalan saat mengetik; tidak mem-publish otomatis.
Cabang dibuat lewat aksi Branch pada post, dengan targetparent_post_ideksplisit; composer yang sama digunakan.
Draft baru dibuat hanya setelah ada konten bermakna, untuk menghindari draft kosong berlebihan.
5.3 Automatic drafts
Autosave dengan debounce rekomendasi 800–1500 ms setelah perubahan, dan flush saat editor kehilangan fokus/halaman ditutup apabila memungkinkan.
Status:Saving…,Saved,Offline / changes pending,Error — Retry.
Server menyimpan draft terbaru; cadangan lokal sementara (IndexedDB) untuk gangguan jaringan; bukan mengklaim sinkronisasi offline penuh.
Saat online kembali, sinkron otomatis dengan pemeriksaanrevision/updated_at; jangan menimpa perubahan lebih baru dari perangkat lain secara diam-diam.
Bila konflik nyata, tampilkan pilihan versi, bukan last-write-wins tanpa pemberitahuan.
Upload lampiran draft harus memiliki statepending/uploading/ready/errordan proses cleanup orphaned media.
Draft tidak muncul dalam feed/search publik aplikasi dan hanya dapat diakses pengguna terautentikasi.
5.4 Interaksi utama
Reply:tanggapan linear di bawah post; bisa reply pada post atau cabang; replies di profil tab Replies.
Like:toggle satu like dari satu pemilik per post; tab Likes memuat daftar posts yang disukai; jangan gunakan hitungan untuk kompetisi.
Bookmark:toggle; tanggal bookmark tersimpan; setelah bookmark boleh tambah satu atau beberapa tag, juga dapat menambah tag kemudian.
Branch:membuat post turunan berstruktur; bukan balasan biasa.
Post dapat diedit atau dihapus dengan konfirmasi, termasuk perlakuan khusus untuk cabang yang mempunyai descendants.
5.5 MyBranches — model dan perilaku
Definisi:Root post tidak punya parent; branch adalah sebuah post denganparent_post_id. Relasi utama adalahtree(setiap branch punya tepat satu parent); referensi silang/linked posts dapat dibuat lewat blok tautan dan dipakai sebagai edge tambahan di Network View. Pisahkan edge parent-child dari edge referensi agar pohon tetap valid.
Cabang dapat memiliki anak tanpa batas kedalaman secara logis; UI harus bisa menangani pohon besar dengan collapse / lazy load.
Pembuatan branch: pilih induk, tulis konten, aturShow on TimelineatauMyBranches Only(default rekomendasi: MyBranches Only; selalu ada opsi jelas).
Pilihan show/hide dapat diubah kapan saja. Mengubahnya tidak boleh mengubahcreated_atmaupunpublished_ataslinya.
Tree View:hierarchy dengan penghubung dan expand/collapse; mudah memahami urutan induk-anak.
Network View:node-link graph pan/zoom, labels, highlight selected, lines for parenting; reference edges beda gaya bila tersedia; batasi jumlah node awal demi kinerja.
Conversation View:post sebagai percakapan bertingkat, urutan logis, teks mudah dibaca dan navigasi keyboard.
Ketiga mode membaca dataset sama. Berpindah mode harus mempertahankan cabang/node yang sedang dipilih bila memungkinkan.
Deep link/branches/[rootId]?view=tree&post=[id]harus membuka konteks terpilih.
Penghapusan post beranak:MVP gunakansoft-delete/tombstoneisi post dan pertahankan relasi anak. Pilihan hapus subtree dapat menjadi operasi terpisah dengan konfirmasi eksplisit.
Lindungi dari siklus parent-child, parent diri sendiri, dan reparent tidak valid. Default MVP tidak menyediakan reparent UI.
5.6 Media Grid + Overlay
Post dapat memuat teks serta media pada blok pilihan, tetapi feed harus menyajikan media sebagai grid ringkas.
1 item: single image/video dengan rasio terbatas agar feed tidak terlalu tinggi.
2 item: 2 kolom, 3 item: layout grid adaptif, 4+: 2x2 empat sel.
Jika total 9 item: posisi keempat menampilkan overlay+5; angka adalah total item dikurangi empat, bukan item kelima saja.
Item mixed image/video dapat berdampingan; video punya badge play dan thumbnail.
Klik thumbnail mana saja membuka viewer pada indeks item tersebut; urutan mengikuti urutan upload yang disimpan.
File aslitidak di-crop permanen. Feed memakai derivative/thumbnailobject-fit: cover; fullscreencontain.
Media lazy-loaded, thumbnail diprioritaskan, jangan preload full resolution seluruh timeline.
5.7 Immersive fullscreen Media Viewer
Background gelap hampir hitam, media ditampilkan sepanjang ruang layar yang tersedia, aspect ratio asli.
X untuk tutup;Esckeyboard; left/right arrow dan tombol nav; swipe touch; indikatorn / total.
Zoom gambar dengan pinch / double tap bila implementasi stabil; tidak memblokir cara close.
Info caption dan tanggal disembunyikan default, bisa dibuka lewat tombol info kecil.
Video controls native/custom aksesibel;tidak autoplay bersuara.
Klik media mempertahankan konteks: keluar kembali ke posisi scroll dan post yang sama.
Akses media tanpa otorisasi harus ditolak meski seseorang mengetahui URL file.
5.8 Simple Search
Input tunggal, case-insensitive keyword substring / pencarian teks penuh sederhana, debounce.
Cari dalam teks blok postinganterbit, termasuk cabang tidak muncul di feed; jangan memasukkan draft.
Cari heading dan quote; indeks konten teks yang dapat dibaca dari block JSON untuk efisiensi.
Hasil menampilkan excerpt, waktu, labelPost/MyBranches; klik membuka post/branch asli.
Tidak ada operator filter lanjutan, AI semantic search, atau penyortiran kompleks pada v1.
5.9 Tag-Based Bookmarks
Satu post bisa memiliki banyak tag bookmark; tag dinormalisasi trim, lower-case, tanpa awalan#dalam database.
Contoh:memories,thoughts,selfgrowth; autocomplete dari tag yang sudah ada.
Halaman Bookmarks memiliki tab/pillsAll,#tag, urutan terakhir dibookmark.
Menghapus tag tidak menghapus post atau bookmark; unbookmark menghapus asosiasi bookmark tersebut sesuai pilihan pengelolaan tag.
Tag bookmarkbukan hashtag teks postingan; tidak otomatis memengaruhi simple search.
5.10 Profile
Cover/header, avatar, display name,@username, bio, joined date, tombolEdit Profile.
Tabs: Posts, Replies, Media, Likes (tanpa angka follower/following).
Posts tab sama dengan aturan visible feed; konten privat hanya dapat dilihat saat login.
Avatar/cover disimpan di bucket privat juga.
5.11 Appearance & accessibility
Default Light Mode setiap pengguna baru; toggle manual Dark Mode; simpan di profil/local preference, hindari flash tema salah saat load.
Tipografi sans-serif sistem / font web ringan, penggunaan whitespace dan border tipis, tidak terlalu banyak card/shadow.
Kontras teks yang layak, focus ring keyboard, label dan alt gambar, tombol ukuran touch memadai,prefers-reduced-motion.
Aksesibilitas keyboard untuk composer, mode switch, graph, viewer dan dialog; Network View harus punya alternatif berbasis daftar/Tree.
Bahasa antarmuka utama: rekomendasiEnglishmengikuti konsep UI yang dirancang; seluruh string harus ditempatkan di i18n dictionary agar bahasa Indonesia mudah ditambahkan nanti.
6. Rekomendasi teknis (default implementasi, masih dapat diganti)
Arsitektur pilihan:website online privat yang dapat diakses antarperangkat. Ini pilihan implementasi yang direkomendasikan karena pilihan hosting sebelumnya belum dijawab,bukan keputusan pemilik yang sudah final.
Lapisan
Rekomendasi
Frontend & server
Next.js App Router + TypeScript
Styling
Tailwind CSS + komponen headless yang aksesibel
Editor
TipTap/ProseMirror atau editor blok lain yang stabil, tetapi Quick Composer UI custom
Database
PostgreSQL melalui Supabase
Authentication
Supabase Auth, hanya allowlisted owner UID,disable public sign-up
File storage
Supabase Storageprivate buckets, authorized download atau short-lived signed URLs
Graph UI
React Flow atau library graph yang terawat; fallback tree list
Validation
Zod/shared schemas, validasi server pada setiap write
Testing
Vitest/unit + Playwright/e2e
Deploy
Hosting yang mendukung Next.js server runtime, database dan storage terpisah
Pertimbangan:stack ini dipilih untuk kecepatan pengembangan dan keamanan berbasis RLS. Codexharus memeriksa dokumentasi dan kompatibilitas versi paket terkinisaat implementasi, serta tidak mengarang paket/API yang belum diverifikasi.
Sumber rujukan teknis resmi:- Next.js App Router: https://nextjs.org/docs/app- Next.js Authentication Guide: https://nextjs.org/docs/app/guides/authentication- Supabase private Storage: https://supabase.com/docs/guides/storage/serving/downloads- Supabase Storage access control: https://supabase.com/docs/guides/storage/security/access-control
7. Data model (skema konseptual)
7.1 Entitas utama
profiles:id (uuid PK, references auth.users),username (unique),display_name,bio,avatar_media_id,cover_media_id,theme_preference ('light'|'dark'),created_at,updated_at.
posts:id uuid PK,owner_id uuid FK,parent_post_id nullable FK posts(id),root_post_id nullable FK posts(id),status ('draft'|'published'|'deleted'),show_in_feed boolean,content_json jsonb,search_text text,revision int,published_at nullable,created_at,updated_at,deleted_at nullable.
media_assets:id uuid PK,owner_id,storage_path,thumbnail_path nullable,mime_type,bytes,width,height,duration_ms nullable,upload_state,created_at.
post_media:post_id FK,media_id FK,sort_order int,block_id nullable; unique(post_id, media_id)dan unique(post_id, sort_order).
replies:id uuid PK,owner_id,post_id FK,body text,created_at,updated_at,deleted_at nullable.
likes:owner_id,post_id,created_at, unique(owner_id, post_id).
bookmarks:id uuid PK,owner_id,post_id,created_at, unique(owner_id, post_id).
bookmark_tags:id uuid PK,owner_id,slug,created_at; unique(owner_id, slug).
bookmark_tag_links:bookmark_id FK,tag_id FK, primary key(bookmark_id, tag_id); validasi keduanya dimiliki owner yang sama.
post_links:id uuid PK,source_post_id,target_post_id,link_type ('reference'),created_at; optional untuk link/quote-blok dan network cross-references.
draft_local_conflicts(opsional): tidak wajib server table; dapat dikelola di editor denganrevisionserta IndexedDB.
7.2 Aturan integritas
Hanya owner yang boleh membaca, menambah, mengubah, menghapus entitas; enforce pada RLSdanserver handler.
parent_post_idharus milik owner dan bukan diri sendiri; pertahankan root ID; cycle protection pada server/DB.
status='published'membutuhkanpublished_at, sedangkan draft tidak tampil pada timeline/search.
root_post_iddari root itu sendiri (pilih konsisten: root id = self). Tetapkan saat insert transaksi untuk menghindari inkonsistensi.
show_in_feedhanya memengaruhi tampilnya item pada timeline,bukan hak akses, status publish, atau pencarian.
Media path unik, tidak bisa diakses publik, metadata sensitif EXIF GPS disarankan dihapus dari derivative dan unggahan sesuai preferensi.
Penyimpanan JSON blocks memakaischema_version, whitelist tipe dan maksimum jumlah blok masuk akal.
7.3 Indeks minimum
posts(owner_id, status, published_at DESC, id DESC).
posts(owner_id, root_post_id, parent_post_id).
indeks search_text menggunakanpg_trgmatau full text index sesuai bahasa dan DB; fallback ILIKE dengan index yang tepat.
bookmarks(owner_id, created_at DESC), unique bookmark/like; indexes pada relasi tags dan media.
8. Keamanan & privasi — non-negotiable
Tidak ada sign-up publik.Akun dibuat manual melalui admin atau skrip provisioning aman; hanya satu owner UID dalam allowlist/config, bukan di-hardcode ke client bundle.
Semua app routes, server actions, API handlers, data fetch, dan mutasi memerlukan session valid dan owner authorization. Jangan mengandalkan penyembunyian tombol atau middleware saja.
Semua tabel mengaktifkan RLSdefault deny; owner-only policies diuji; server-side service key tidak boleh dikirim ke browser.
Semua bucket penyimpanan privat. Tidak ada media URL publik permanen. Signed URL jangka pendek jangan disimpan di database sebagai canonical URL.
Jangan caching halaman privat ke CDN publik; gunakan appropriate private/no-store strategy untuk respons berisi data sensitif.
HTTPS, secure HttpOnly cookie saat relevan, CSRF mitigations sesuai auth stack, rate limit login, optional MFA, aman dari XSS lewat sanitasi blocks.
Validasi uploads berdasarkan MIME yang diverifikasi, size, content sniffing dan batas kuota; jangan percaya ekstensi. Nama file diganti ID acak, hindari file executable / SVG berisiko.
Hapus token/session pada logout, dan cegah data pribadi tertinggal melalui offline browser cache tak terenkripsi di shared device; dokumentasikan trade-off draft IndexedDB.
Error messages tidak mengungkap detail storage path maupun informasi akun.
Backup + restore diuji sungguhan.Private bukan berarti end-to-end encryption: jangan mengklaim E2EE apabila tidak ada implementasinya.
9. Kebijakan media & performa
Angka berikut merupakandefault MVP yang bisa dikonfigurasi, bukan keputusan akhir pemilik:
Format gambar: JPEG/PNG/WebP. Maksimum rekomendasi 10 MB per file; thumbnail WebP/AVIF saat cocok.
Video MP4/H.264 compatible, durasi maksimum awal 60 detik, ukuran maksimum awal 100 MB; validasi server; batas disesuaikan provider.
Maksimum awal20 item media per postagar+Nberguna. Jumlah ini config, bukan hardcoded ke UI.
Thumbnail media 320–800px sesuai kegunaan, optional retina variant; simpan original dengan akses privat.
Uploader progress, retry, cancel; orphan cleanup aman.
Feed pagination 20 item per page, infinite scroll opsional, skeleton minimal.
Query graph lazily; untuk pohon sangat besar, expand per cabang daripada fetch seluruh node.
Target performaindikatif, bukan jaminan: interaksi editor terasa instan, waktu load awal baik pada jaringan 4G wajar, tidak ada layout shift signifikan.
10. Alur end-to-end yang harus berjalan
Flow A — Login
Akses/tanpa sesi -> redirect/login-> owner sign-in -> kembali ke Home; selain owner atau tanpa sesi tidak bisa memperoleh JSON, thumbnail, maupun original media.
Flow B — Buat post
Home -> composer -> tulis beberapa paragraf -> tambah 5 foto -> reorder -> publish -> post tampil paling atas -> grid 2x2 thumbnail akhir+1-> buka thumbnail ke-2 -> viewer mulai pada media ke-2, fullscreen -> tutup -> posisi feed tetap.
Flow C — Autosave draft
Mulai menulis -> status Saving -> Saved -> refresh -> draft tetap ada -> buka di perangkat lain -> data tersedia -> publish -> draft hilang dari daftar draft aktif; jika offline saat mengetik, pending disimpan lokal dan konflik tak hilang diam-diam.
Flow D — Branch dengan visibility manual
Post P -> Branch -> post Q sebagai child P -> pilihMyBranches Only-> Q tidak terlihat di Home, terlihat di/branches, search -> ubah Q menjadiShow on Timeline-> Q muncul di Home pada posisi berdasarkanpublished_ataslinya -> anak Q dapat dibuat.
Flow E — Tiga branch views
Buka root P dengan 2 cabang, satu cabang anak, dan satu reference link -> Tree menampilkan hierarki -> Network menampilkan nodes dan optional reference edges -> Conversation menampilkan nested content -> klik node yang sama di ketiga mode menavigasi post yang benar.
Flow F — Bookmarks
Like bukan bookmark; bookmark P -> tambahmemoriesdanthoughts-> Bookmark tab #memories menemukan P -> hapus satu tag, P masih bookmarked -> unbookmark P, P keluar dari bookmark list namun tidak terhapus dari feed.
Flow G — Simple Search
Cari frasa dalam postingan branch hidden -> muncul hasil -> klik menuju post context -> draft dengan frasa samatidakmuncul.
11. State design & edge cases
Empty timeline, no search results, no bookmarks, no drafts, no branches -> empty states bersih dengan CTA sesuai konteks.
Failure unggah media tidak membuat post mengacu ke filepending/rusak.
Putus jaringan saat publish: idempotency key; jangan terbit dua post akibat retry.
Two-tab edit: revision conflict, pilih simpan atau bandingkan, tanpa silent overwrite.
Delete post parent memiliki descendants: tampil tombstone, tidak merusak Tree, Network, Conversation.
Upload 1/2/3/4/5/20 media: tepat grid dan overlay.
Search UTF-8, emoji, teks panjang, tanda baca, keyword kosong, akun lain unauthorized.
Video unsupported/browser playback issue: fallback download otentikasi, bukan link publik.
Keyboard focus trap saat viewer/dialog; close mengembalikan fokus ke elemen asal.
12. Nonfunctional requirements
Responsive dari lebar layar 320px hingga desktop besar.
Browser terkini Chrome, Edge, Firefox, Safari mobile (uji minimal desktop Chromium dan mobile WebKit).
Struktur semantic HTML; keyboard usability; labels; color contrast; respect reduced motion.
Data migrations reproducible, type checking, linting, seed dev fake content, secrets via env vars.
Central error boundary, not-found, offline/failure states, secure logging tanpa menaruh isi post pribadi dalam log.
No external tracking analytics by default; no ads; no third-party social widgets.
Backup export: JSON posts/branches/bookmarks/tags/replies + media original, disertai manifest mapping; import/restore diuji pada environment terpisah. Backup terenkripsi bila menyimpan data privat di lokasi pihak ketiga.
Perubahan skema blok dan database harus menggunakan versioning/migrasi.
13. Prioritas build / tahapan pengembangan
Phase 0 — Repo & fondasi
Deliverables: scaffold Next.js/TypeScript, styling, lint/test, env.example, auth owner-only, schema & migrations, RLS, private storage, seed lokal, README setup.
Gate:pengguna lain/tanpa login tidak dapat membuka API atau file; proyek berjalan lokal.
Phase 1 — Core Social MVP
Deliverables: adaptive shell, Light First theme toggle, login, Profile minimal, Home feed, Quick Composer teks & blok dasar, post detail, edit/soft-delete, Reply/Like, Simple Search.
Gate:alur post teks dan interaksi bekerja end-to-end setelah refresh.
Phase 2 — Media & Drafts
Deliverables: upload foto/video, optimized grid ++N, immersive media viewer, autosave server/local fallback, Drafts list, status sync, media cleanup.
Gate:5+ uploads, viewer, draft recovery, orphan handling teruji.
Phase 3 — MyBranches
Deliverables: parent-child model, manual show/hide timeline, branch composer, Tree View, Conversation View, Network View, linking, deep link, deletion tombstone.
Gate:semua view sinkron, branch hidden tidak masuk feed tetapi masuk search.
Phase 4 — Bookmarks & Hardening
Deliverables: tagged bookmarks, profile tabs, accessibility improvements, backup/export/import, privacy/authorization tests, responsive polish, deployment documentation.
Gate:semua acceptance tests lolos; deploy private dapat diakses dua perangkat.
Phase 5 — Optional (bukan bagian scope final)
PWA, advanced editor block enhancements, version history, On This Day/Calendar Archive setelah pemilik menentukan, perbaikan offline sync yang lebih kaya.
14. Acceptance criteria / definition of done
☐ Brand ditulis persismy thought.di title, navbar, app metadata.
☐ Aplikasi hanya mempunyai satu akun aktif, tidak ada registrasi publik.
☐ Tanpa login, semua halaman, API, dan media privat tertutup.
☐ Feed kronologis, mixed text/photo/video dan responsive.
☐ Quick Composer bisa membuat post, menambah/mengurut blok, mengedit.
☐ Draft otomatis selamat setelah refresh, jaringan putus dijelaskan, sinkron antarperangkat online.
☐ Reply, Like, Bookmark berjalan dan state bertahan setelah refresh.
☐ Bookmark tags banyak-per-post, autocomplete, filter, edit, hapus tag.
☐ MyBranches nesting mendukung anak-cucu, tidak ada siklus.
☐ Visibilitas cabang dapat diganti manual tanpa menghapus atau mengubah tanggal.
☐ Tree, Network, Conversation View menampilkan data identik dan link ke node benar.
☐ Search keyword menemukan published hidden branches tetapi tidak draft.
☐ Grid 1–4 media dan+Nuntuk lebih dari empat akurat.
☐ Viewer fullscreen menampilkan original aspect ratio, prev/next, swipe, Esc, close.
☐ Light mode awal, Dark Mode toggle persisten.
☐ Desktop sidebar dan mobile bottom nav; settings via profile mobile.
☐ Classic Profile dengan Posts/Replies/Media/Likes, tanpa followers count.
☐ Accessibility, security testing, test automation, data export/restore lulus.
☐ Ada README teknis jelas,.env.example, scripts migration/seed, test instructions, deployment plan.
15. API / services kontrak awal (bebas penyesuaian internal)
Auth:getSession,assertOwner(server-only).
Posts:listFeed(cursor),getPost(id),createDraft,updateDraft(revision),publishPost,editPost,softDeletePost.
Replies:listReplies(postId),createReply,editReply,deleteReply.
Interactions:toggleLike,toggleBookmark,setBookmarkTags.
Branches:createBranch(parentId, showInFeed),setBranchVisibility,getBranchGraph(rootId),getBranchConversation(rootId).
Search:searchPublishedPosts(query, cursor).
Media:initPrivateUpload,finalizeUpload,getAuthorizedMedia,deleteUnreferencedMedia.
Profile:getProfile,updateProfile,listProfileTab.
Data:exportArchive,validateRestore,restoreArchive(restore dibatasi dan konfirmasi).
Semua mutasi wajib mengecek session + ownership + schema validation di server. Codex boleh memilih Next.js server actions maupun route handlers sesuai kebutuhan, tetapi tidak boleh menaruh credential/service role dalam client.
16. Instruksi implementasi untuk Codex
ROLE:Act as a senior full-stack engineer and product designer. Build an actual production-minded private, single-user social web application named exactlymy thought.based on this PRD. Do not produce only static mockups.
Priority:Security and persistence first, then responsive social UX, media handling, MyBranches, search and bookmarks. The product is private by default. Enforce owner-only access in database, API and object storage, not just UI.
Execution:Inspect the existing repository before changing files. If empty, scaffold a Next.js App Router + TypeScript project. Verify versions/dependencies against current documentation. Implement incrementally per Phase 0–4 with tests, type checking and database migrations. After each phase, give a concise summary of what is built, how to run/test, and blockers requiring credentials. Do not fabricate deployment or test results.
No guessing about owner-provided data:use safe placeholders for domain, auth provider secrets, profile photo, username, and biography; put secrets in environment variables. Do not claim optional feature choices were finalized.
Core invariants:chronological feed; Quick Composer + blocks; autosave; four essential interactions; MyBranches with Tree/Network/Conversation, manual branch timeline visibility; simple search including hidden-from-feed branches; tagged bookmarks; light-first minimalist UI; adaptive navigation; full-screen media viewer; grid++N; owner-only data.
Deliverables:runnable code, migrations, RLS/storage policies,.env.example, seed demo data, automated test suite, local setup guide, deployment checklist, private media handling, export/restore strategy, and verification evidence. Ask for secrets or deployment access only at the point they are actually needed; keep building locally with mocks/test services otherwise.
17. Open decisions (non-blocking defaults)
Pertanyaan
Default agar implementasi dapat berjalan
Hosting?
Online private web (Next.js host + Supabase),belum final
Nama domain?
Pending, gunakan localhost saat development
Owner email / user ID?
Pending; provisioning lewat env/admin, jangan masukkan data asli ke repo
Maksimum foto/media?
20 per post (config)
Video maksimum?
60 detik, 100 MB (config)
Bahasa UI?
English; struktur i18n memudahkan Indonesia
Isi profil?
Safe placeholders dapat diedit dari UI
Autosave?
Debounce ~1 detik, server + local pending fallback
MyBranches default visibility?
MyBranches Only, selectable per branch
Fitur Memories/On This Day?
Out of scopesampai diputuskan
Backup cadence?
Ekspor manual v1; otomatis terjadwal opsional
18. Kriteria hasil akhir
Aplikasi dinyatakan selesai untuk rilis pribadi setelah semua fitur yangsudah diputuskanbekerja nyata dengan data persisten, aman untuk satu akun, responsif di HP/laptop, teruji dalam skenario happy path + edge cases, dapat dijalankan dan dideploy dengan dokumentasi, dan bisa mengekspor/merestore data. Proposal ini adalah spesifikasi untuk membangun produk, bukan klaim bahwa website sudah dibuat atau di-host.

my thought.your thoughts. your space. just you.
