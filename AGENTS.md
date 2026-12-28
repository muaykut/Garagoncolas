# AGENTS.md

## 1. Proje

Garagoncolas, Three.js ve Socket.IO kullanan gerçek zamanlı,
çok oyunculu bir tarayıcı RPG oyunudur.

Proje üçüncü şahıs ve izometrik kamera modlarını destekler.

Temel hedefler:

- Oynanabilirlik
- Görsel kalite
- Kararlı kare süreleri
- Çok oyunculu senkronizasyon
- Kayıt bütünlüğü
- Geriye dönük uyumluluk

## 2. İletişim

- Kullanıcıyla Türkçe iletişim kur.
- Kod tanımlayıcılarında mevcut isimlendirmeyi koru.
- Yapılan değişiklikleri anlaşılır şekilde açıkla.
- Ölçülmemiş performans iyileştirmelerini kesin sonuç
  olarak sunma.
- Çalıştırılamayan testleri açıkça belirt.

## 3. Çalışmaya başlamadan önce

- Kod değiştirmeden önce kısa plan yaz ve onayımı bekle.
- README.md ve package.json dosyalarını incele.
- git status --short çalıştır.
- İlgili kaynak dosyalarını ve testleri incele.
- Kullanıcının mevcut değişikliklerini koru.
- İstenen görevin kapsamını belirle.
- Oyun zaten çalışıyorsa mevcut oturumu koru.

Kullanıcı yalnızca inceleme istediğinde proje dosyalarını
oluşturma, düzenleme veya silme.

## 4. Teknoloji yığını

- Node.js >=22
- JavaScript ES Modules
- TypeScript
- Three.js
- Vite
- Express
- Socket.IO
- MongoDB veya yerel JSON kayıtları
- Node.js test runner
- Playwright ile tarayıcı doğrulaması

Mevcut teknoloji yığınını koru.

Gerekmedikçe yeni framework, bağımlılık veya build sistemi
ekleme.

## 5. Proje mimarisi

### src/

İstemci kodlarını içerir.

- main.ts istemci giriş noktasıdır.
- valley/app.js istemci koordinasyonunu yönetir.
- valley/three-scene.js 3D sahneyi yönetir.
- valley/ hareket, kamera, dünya ve animasyon içerir.
- realm/ geometri yardımcılarını içerir.
- vfx/ görsel efektleri içerir.

Yeni sistemleri uygun modüllere ayır.

app.js içine bağımsız sistemlerin bütün uygulamasını
eklemekten kaçın.

### server/

Sunucu ve oyun simülasyonunu içerir.

- server.mjs HTTP, Socket.IO ve kayıt işlemlerini yönetir.
- modules/valley.mjs ana oyun simülasyonudur.
- modules/equipment.mjs ekipman kurallarını yönetir.
- modules/life-system.js yaşam becerilerini yönetir.
- hamachi.mjs ve lan.mjs ağ paylaşımını yönetir.

Sunucu oyun durumunun yetkili kaynağıdır.

Hasar, ekipman, envanter, ödül, üretim ve ekonomi
işlemlerini sunucuda doğrula.

İstemciden gelen verileri doğrulamadan kullanma.

### shared/

İstemci ve sunucunun ortak kullandığı veri ve kuralları
içerir.

Yeni ortak hesaplamaları mümkün olduğunda burada tut.

Aynı oyun kuralını istemci ve sunucuda birbirinden
bağımsız şekilde tanımlama.

JSON kimliklerini ve mevcut veri şemalarını koru.

### public/

Modelleri, dokuları ve statik oyun varlıklarını içerir.

Mevcut varlıkları açık talimat olmadan silme veya
üzerlerine yazma.

### tests/

Oyun sistemlerinin otomatik kontrollerini içerir.

Bir sistemin davranışını değiştirirken ilgili testleri
incele ve gerektiğinde güncelle.

## 6. Çalıştırma komutları

Bağımlılıklar eksikse:

    npm ci

Yerel oyun:

    npm start

Geliştirme ortamı:

    npm run dev

Üretim derlemesi:

    npm run build

Üretim önizlemesi:

    npm run preview

LAN:

    npm run start:lan

Hamachi:

    npm run start:hamachi

Web sunucusu:

    npm run start:web

Varsayılan geliştirme adresleri:

- İstemci http://127.0.0.1:43227/
- Sunucu http://127.0.0.1:43228/

Çalışan bir sunucuyu gerekmedikçe yeniden başlatma.

## 7. Three.js ve grafik kuralları

- Mevcut Three.js sürümüyle uyumluluğu koru.
- LOD sistemini ve mesafe geçişlerini koru.
- Gereksiz draw call artışından kaçın.
- Uygun yerlerde instancing ve batching kullan.
- Geometri, materyal ve dokuları yeniden kullan.
- Render döngüsünde gereksiz nesne üretme.
- Kullanılmayan GPU kaynaklarını dispose et.
- Her karede gereksiz DOM güncellemesi yapma.
- Mevcut worker sistemlerini koru.
- Görünmeyen nesnelerin işlem maliyetini azalt.
- Kamera modlarının ikisini de doğrula.

Grafik optimizasyonlarında görsel kaliteyi karşılaştır.

Performans değerlendirmesinde mümkün olduğunda:

- FPS
- CPU kare süresi
- GPU kare süresi
- Draw calls
- Üçgen sayısı
- Bellek kullanımı

ölçümlerini raporla.

## 8. Karakter ve animasyon

Wolfmark karakterinde aşağıdaki özellikleri koru:

- İskelet ve kemik isimleri
- Animasyon klipleri
- Silah bağlantı noktaları
- El ve ayak temasları
- Yay ve ok hizalaması
- LOD geçişleri
- Mevcut hareket yönleri

Model veya animasyon değişikliklerinde ilgili
wolf-motion, wolf-lod ve wolfmark-packed testlerini çalıştır.

Orijinal model dosyalarını referans olarak koru.

## 9. Oynanış

Bir özellik eklerken mevcut sistemlerle etkileşimini
kontrol et.

Özellikle:

- Omuz kamerası
- İzometrik kamera
- Hareket ve çarpışma
- Nişan alma
- Yakın ve uzak dövüş
- Yetenekler
- Envanter ve ekipman
- Balıkçılık
- Odunculuk
- Kasaplık
- Üretim ve ticaret
- Harita
- Tuş atamaları

Mevcut kontrolleri kullanıcı talebi olmadan değiştirme.

Yeni eylemleri mevcut tuş atama sistemiyle bütünleştir.

## 10. Ağ ve çok oyunculu sistem

- Socket.IO olay isimlerini ve veri biçimlerini koru.
- Protokol değişikliklerinde iki tarafı birlikte incele.
- Hareket ve savaş girdilerini sunucuda doğrula.
- Bağlantı kopması ve yeniden bağlanmayı test et.
- Aynı karakterin birden fazla oturumunu dikkate al.
- Gereksiz ağ paketleri ve büyük snapshot üretme.
- LAN ve Hamachi uyumluluğunu koru.

## 11. Veri ve kayıt güvenliği

Aşağıdaki dosyaları ve bilgileri koru:

- data/world-save.json
- .env
- MongoDB bağlantı bilgileri
- Oyuncu kayıtları
- Parola özetleri
- Davet bilgileri

Gerçek oyuncu kayıtlarını test amacıyla kullanma.

Testleri izole geçici verilerle çalıştır.

Bozuk kayıt dosyalarını otomatik olarak boş kayıtlarla
değiştirme.

Kayıt formatı değişikliklerinde eski kayıtlarla
uyumluluğu değerlendir.

Gizli bilgileri loglara veya yanıtlara yazma.

## 12. Testler

Mevcut Node.js testlerini çalıştırmak için:

    node --test "tests/*.mjs"

Tek bir test için:

    node --test tests/movement.mjs

Değişiklikle ilgili testleri öncelikle çalıştır.

Kapsamlı değişikliklerde bütün testleri ve üretim
derlemesini doğrula.

Testlerin geçmesi amacıyla doğrulamaları kaldırma veya
gereksiz şekilde gevşetme.

Önceden mevcut hatalar ile yeni oluşan hataları ayır.

tests/shoulder-pointer.js aktif tarayıcı oturumu
gerektiren ayrı bir kontroldür.

## 13. Playwright doğrulaması

İstemci veya oynanış değişikliklerinde çalışan oyunu
Playwright ile kontrol et.

Varsayılan adres:

    http://127.0.0.1:43227/

Değişikliğin kapsamına göre şunları doğrula:

- Sayfanın yüklenmesi
- Konsol hataları
- Başarısız ağ istekleri
- Karakter seçim ekranı
- Dünya yükleme
- Kamera geçişleri
- Hareket
- Savaş
- Arayüz panelleri
- Ekran çözünürlükleri

Aktif kullanıcı kayıtlarını değiştirmeden test yap.

Gerektiğinde izole bir test dünyası kullan.

Görsel değişikliklerde mümkünse aynı kamera açısıyla
önce ve sonra ekran görüntüleri karşılaştır.

## 14. Sürüm ve Git kuralları

- Mevcut sürüm numarasını kendiliğinden değiştirme.
- README değişiklik günlüğünün biçimini koru.
- package-lock.json dosyasını gereksiz yere değiştirme.
- Kullanıcı değişikliklerini geri alma.
- Açık talimat olmadan commit veya push yapma.
- Açık talimat olmadan release oluşturma.
- .github otomasyonlarını kapsam dışında değiştirme.

## 15. Görev tamamlama

Görev sonunda aşağıdaki bilgileri paylaş:

1. Yapılan değişiklikler
2. Değiştirilen dosyalar
3. Çalıştırılan testler
4. Başarılı ve başarısız test sayıları
5. Build sonucu
6. Playwright ve konsol sonuçları
7. Varsa performans ölçümleri
8. Bilinen sorunlar ve doğrulanamayan noktalar

Yalnızca gerçekten gerçekleştirilen kontrolleri
başarılı olarak bildir.
