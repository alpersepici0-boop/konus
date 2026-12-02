# Konuş: Web sürümü (iPhone için)

Safari'de çalışan, ana ekrana eklenebilen, ilk açılıştan sonra **internetsiz** çalışan İngilizce konuşma uygulaması.

## Yayınlama (bir kez, bilgisayardan ~10 dakika)

1. **github.com**'a giriş yap → sağ üstte **+** → **New repository**.
   - Repository name: `konus`
   - **Public** seçili olsun (ücretsiz yayın için gerekli)
   - **Create repository**
2. Açılan sayfada **uploading an existing file** bağlantısına tıkla.
3. Bu klasörün **içindeki her şeyi** (index.html, app.js, lessons, vendor, icons… klasörün kendisini değil) sürükleyip bırak → **Commit changes**.
4. Repo'da **Settings** → soldan **Pages** → Branch: **main**, klasör: **/(root)** → **Save**.
5. 1–2 dakika bekle. Adresin: `https://KULLANICI-ADIN.github.io/konus/`

## iPhone'a kurulum

1. iPhone'da **Safari** ile adresi aç.
2. Alttaki **Paylaş** düğmesi (□↑) → **Ana Ekrana Ekle** → **Ekle**.
3. Ana ekrandaki **Konuş** simgesinden aç. **Wi-Fi'deyken** ilk açılışta konuşma motoru iner (~45 MB, birkaç dakika). Üstteki çubuk dolunca hazır.
4. Mikrofon izni sorulunca **İzin Ver**.

Bundan sonra uçak modunda da çalışır.

> Not: iPhone, ana ekrana eklenen uygulamayla Safari'nin depolamasını ayrı tutar. Motoru **ana ekrandaki simgeden açtıktan sonra** indir, yoksa iki kez iner.

## Güncelleme

Yeni dosyaları aynı repoya yükle (üzerine yaz). Uygulama bir sonraki internetli açılışta kendini günceller.

## İçerik

| Dosya | Görevi |
|---|---|
| `core.js` | Normalizasyon, telaffuz puanı, diyalog motoru (Flutter sürümüyle aynı kurallar) |
| `stt-worker.js` | Whisper tiny.en ile cihaz içi konuşma tanıma |
| `app.js` | Ekranlar, mikrofon, seslendirme |
| `sw.js` | Çevrimdışı önbellek |
| `lessons/` | A1'in 10 ünitesi |
| `vendor/` | transformers.js 4.3.2 + ONNX Runtime (Apache-2.0 / MIT lisansları ekli) |
