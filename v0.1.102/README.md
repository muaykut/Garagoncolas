# Saim’in Yeri · v0.1.102

## İlk çalıştırma

ZIP dosyasını tamamen çıkarın. Node.js 22 veya daha yeni bir LTS sürümü ve npm kurulu olmalıdır. [Node.js indir](https://nodejs.org/en/download/)

oyunu-ac.cmd veya start-game.cmd dosyasına çift tıklayın. İlk açılışta eksik paketler internet üzerinden otomatik kurulur. Tarayıcı açıldıktan sonra oyun boyunca komut penceresini açık tutun. Kapatmak için Ctrl+C kullanın.

## Oynanış

Esc → Ayarlar → Oynanış bölümünden kontrol biçimini seçin. V ile aynı karakteri kullanarak mod değiştirebilirsiniz.

| Eylem | Omuz kamerası | İzometrik |
| --- | --- | --- |
| Hareket | WASD veya ok tuşları | Sol tık, WASD veya ok tuşları |
| Kamera | Sahneye tıklayıp fareyi hareket ettirin | Sağ tuşla sürükleyin |
| Temel saldırı | Nişan alıp sol tıklayın | Sol tıkla hedef seçip Boşluk tuşuna basın |
| Yakınlaştırma | Fare tekerleği | Fare tekerleği |

Meydanda Kâhya İlyas ile G tuşuyla konuşun. B çantayı, I donanımı, F üretimi, K karakter gelişimini ve L yaşam becerilerini açar.

## Kayıt ve testler

Sunucu kayıtları bu klasördeki data/world-save.json dosyasında yerel olarak tutulur. Önceki sürümlerin kayıtları otomatik aktarılmaz.

~~~powershell
npm.cmd run build
node tests/controls.mjs
node tests/merged.mjs
~~~
