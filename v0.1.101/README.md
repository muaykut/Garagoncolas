# Karadeniz Realm · v0.1.101

Three.js ve Node.js ile geliştirilen Türkçe çevrimiçi rol yapma oyunu. Saimin Yeri'nde karakterini oluştur, vadide orklarla savaş ve topladığın eşyaları pazarda sat.

## Başlatma

Node.js 20 veya üzeri ve WebGL 2 destekleyen bir tarayıcı gerekir. Windows'ta `oyunu-ac.cmd` dosyasına çift tıkla. İlk çalıştırmada Three.js kurulumu için internet bağlantısı gerekir.

Terminalde çalıştırmak için

```sh
npm ci
npm start
```

Terminalde gösterilen adresi aç. Varsayılan port 3003 doluysa sunucu sıradaki uygun portu kullanır. Windows PowerShell betik çalıştırmayı engellerse `npm.cmd` kullan.

## Kontroller

WASD ile hareket et. Sağ fare tuşunu basılı tutup sürükleyerek kamerayı çevir, tekerlekle yakınlaştır. Boşluk temel saldırıyı, Q sınıf yeteneğini, Shift kaçınmayı çalıştırır. B envanteri, M haritayı, K gelişimi, P pazarı açar.

## Toplama ve kasaplık

M ile haritayı açıp Doğu çayırı, Kıyı ovası veya Yayla eteğine git. Krem renkli noktalar yakınındaki kuzuları gösterir. Sol tıkla bir kuzu seç, Boşluk veya Q ile saldır. Cesede 2,5 metre yaklaş, dur ve E tuşuna bas. İki saniyelik işlemi E, Esc veya hareket ederek iptal edebilirsin. Hasar almak da işlemi iptal eder.

L ile Yaşam Becerileri panelini aç. Temel Kasap Bıçağı alet yuvasında hazır gelir. İki başarılı işlemden sonra Toplama derecen Acemi 2 olur. Sürü, enerji, alet, deneyim ve ürün ayarları [life-config.js](life-config.js) dosyasındadır.

## Geliştirme

- `npm run build` kaynak dosyalarının sözdizimini denetler.
- `npm test` geçici bir dünyada tarayıcı ve sunucu testlerini çalıştırır. Edge veya BROWSER_PATH ile seçilen Chromium tabanlı bir tarayıcı gerekir.
- `npm run bake` dokuları yeniden üretir. Hazır dokular depoya dahildir.

Oyuncu kayıtları ve oturum bilgileri yerel `world.json` dosyasında tutulur. Bu dosyayı paylaşma. Sunucu tüm ağ arayüzlerini dinler. Geliştirme sürümünü güvenilir bir ağda kullan.
