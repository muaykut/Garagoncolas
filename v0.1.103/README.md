# Saim’in Yeri · v0.1.103

## İlk çalıştırma

ZIP dosyasını tamamen çıkarın. Node.js 22 veya daha yeni bir LTS sürümü ve npm kurulu olmalıdır. [Node.js indir](https://nodejs.org/en/download/)

oyunu-ac.cmd veya start-game.cmd dosyasına çift tıklayın. İlk açılışta eksik paketler internet üzerinden otomatik kurulur. Tarayıcı açıldıktan sonra oyun boyunca komut penceresini açık tutun. Kapatmak için Ctrl+C kullanın.

## Yerel ağda oyun

Aynı Wi-Fi veya Ethernet ağında sadece ev sahibi `lan-ac.cmd` dosyasını çalıştırır. Ev sahibi otomatik açılan 127.0.0.1 sayfasını kullanır. Diğer oyuncular konsoldaki bağlantıyı #davet bölümüyle birlikte tarayıcıda açar. Kendi bilgisayarlarında sunucu başlatmazlar. İnternet üzerinden port yönlendirmesi gerekmez.

Oyun açıksa LAN aynı dünyayı paylaşır. İki sürüm açıksa istediğiniz yerel oyun adresinin portunu seçin. Örneğin `.\lan-ac.cmd --world=43227` komutuyla açık olan 43227 dünyasını paylaşabilirsiniz. Bu durumda iki pencereyi de açık tutun. Kayıtlar seçilen dünyada kalır. Farklı ağ kartları varsa `--ip=192.168.1.10` gibi kendi yerel adresinizi belirtin.

Yalnızca güvendiğiniz yerel ağlarda kullanın. Misafir Wi-Fi izolasyonu veya güvenlik duvarı bağlantıyı engelleyebilir. Her açılışta yeni bir davet üretilir.

## Hamachi ile birlikte oynama

Herkes Hamachi'yi açıp aynı özel ağa katılsın. Sunucu sahibi açık oyunu Ctrl+C ile kapatıp `hamachi-ac.cmd` dosyasını çalıştırsın. Ev sahibi otomatik açılan yerel sayfadan oynar. Arkadaşlar konsoldaki bağlantının tamamını (#davet kısmı dahil) tarayıcıda açar. Onların oyun dosyalarını kurması gerekmez.

Her açılışta davet yenilenir. Bağlantıyı yalnızca güvendiğiniz kişilerle paylaşın. Pencereyi açık tutun. Erişim engellenirse Windows Güvenlik Duvarı'nda yalnızca Hamachi bağdaştırıcısında gösterilen TCP portuna arkadaşlarınızın Hamachi IPv4 adreslerinden izin verin. Modemde port açmanız gerekmez. Normal açılış yerel kalır.

## Oynanış

Esc → Ayarlar → Oynanış bölümünden kontrol biçimini seçin. V ile aynı karakteri kullanarak mod değiştirebilirsiniz.

| Eylem | Omuz kamerası | İzometrik |
| --- | --- | --- |
| Hareket | WASD veya ok tuşları | Sol tık, WASD veya ok tuşları |
| Kamera | Sahneye tıklayıp fareyi hareket ettirin | Sağ tuşla sürükleyin |
| Temel saldırı | Nişan alıp sol tıklayın | Sol tıkla hedef seçip Boşluk tuşuna basın |
| Yakınlaştırma | Fare tekerleği | Fare tekerleği |

Meydanda Kâhya İlyas ile G tuşuyla konuşun. B, I veya Tab ile ekipman ve çantayı birlikte açın. Çantadan bir eşya seçip Kuşan düğmesine basın. Takılı eşyayı çıkarmak için yuvasını seçip F tuşuna basın. Oyun ekranında F üretimi, K veya L geliştirme ve yaşam becerilerini açar.

## Kayıt ve testler

Sunucu kayıtları bu klasördeki data/world-save.json dosyasında yerel olarak tutulur. Önceki sürümlerin kayıtları otomatik aktarılmaz.

~~~powershell
npm.cmd run build
node tests/controls.mjs
node tests/merged.mjs
node tests/session.mjs
node tests/movement.mjs
node tests/saves.mjs
node tests/hamachi.mjs
~~~
