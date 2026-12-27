# Garagoncolas · v0.1.116

## Değişiklik günlüğü

### v0.1.116

- Moloz Mustafa’nın yarım bıraktığı.

### v0.1.115

- **Esc → Ayarlar** bölümüne V-Sync ve maksimum FPS seçenekleri eklendi. Varsayılan olarak V-Sync açık ve oyun içi FPS sınırı kapalı. Sınırsız, 30, 60, 120, 144 veya 240 FPS seçebilir ya da 15–1000 arasında bir değer girebilirsiniz. 0 ve boş alan sınırı kaldırır.
- V-Sync kapatıldığında oyun bağımsız zamanlayıcı kullanır. Tarayıcı, ekran ve sürücü gösterilen kare hızını sınırlayabilir. **Varsayılan Tuşlar / Ayarlar** tuş atamalarını ve kare hızı tercihlerini sıfırlar.
- İzometrik modda **Space**, yakındaki en yakın geçerli hedefe saldırır. **M** haritasında yakın çevredeki canlı hedefler gösterilir. Harita kapanınca işaretçi güncellemeleri durur.
- Otlaklarda toynak izleri, nemli toprak, yonca ve rüzgârda hareket eden çimen kümeleri eklendi.
- Sekme gizlendiğinde istemci çizimi durur. Sabit nesnelerin GPU’ya tekrar gönderilmesi ve animasyon hesaplarında geçici bellek kullanımı azaltıldı.
- Kullanılmayan eski yüzey üretim işçisi ve muhafız animasyon modülü kaldırıldı. Mevcut modeller ve dokular korundu.

**Kurulum** — GitHub’ın Source code (zip) veya Source code (tar.gz) arşivini çıkarın. Node.js 22 veya üstü ve npm ile v0.1.115 klasöründeki oyunu-ac.cmd dosyasını çalıştırın.

### v0.1.114

- Oyun optimize edildi.

**Güçlü Atış artık yay gerilirken başlayıp hedefe çarptığında sona eren dört aşamalı bir efekte sahip.** Bu sürümde kale ve kıyı görünümü, odunculuk ve kasaplık animasyonları, harita ve tuş atamaları da yenilendi.

### Önce bu tuşlara bakın

- **E** ile kesilebilir huşun yanında ağaç kesin veya avladığınız kuzunun yanında kasaplık yapın. İkisi de yakındaysa en yakın hedef seçilir. Hedef yoksa E, atılma yeteneğini kullanır.
- **Space (Boşluk)** ile kıyıda suya dönüp olta atın. Üçüncü dalıştan sonra aynı tuşla çekin. Yeşil bölge iyi, altın bölge mükemmel sonuç verir. Balıkçılık dışında omuz kamerasında Space ile zıplayın.
- **I** ekipman ve çantayı, **M** haritayı açıp kapatır. **L** geliştirme ve yaşam becerilerini açar. **Tab**, **B** ve **K** artık panel açmaz. Ok tuşlarıyla hareket kaldırıldı. H, Z ve J ağaç kesme, kasaplık ve olta için kullanılmaz.
- **Esc → Ayarlar → Tuş atamaları** bölümünde bir tuşa tıklayıp yenisini seçin. Çakışmalar uyarıyla gösterilir. Esc bekleyen atamayı iptal eder. **Varsayılan Tuşlar / Ayarlar** kayıtlı tuş düzenini ve FPS tercihlerini sıfırlar. Atamalar tarayıcıda saklanır.

### Varsayılan kontroller

| Tuş | İşlev |
| --- | --- |
| W / A / S / D | İleri / sol / geri / sağ |
| Shift / Ctrl / C | Basılı tutarak koş / kaçın / çömel |
| Sol tık | Omuz kamerasında nişan alıp saldır. İzometrik görünümde zemine tıklayarak yürü, hedefe tıklayarak seç, seçili hedefe tekrar tıklayarak saldır. |
| Sağ tık | Avcı bıçağı. İzometrik modda sağ tuşla sürükleyerek kamerayı döndür. |
| Q / R | Güçlü Atış / hançer darbesi |
| E | Ağaç kes, kasaplık yap veya uygun hedef yoksa atıl |
| Space | Olta at ve çek veya omuz kamerasında zıpla |
| G / T | Konuş veya satıcıyla etkileşime gir / yakındayken depoyu aç |
| 1 / 2 / 3 | Can iksiri / mana iksiri / pirzola |
| Alt / X | Omuz kamerasında serbest bakış / imleci serbest bırak veya yakala |
| V / Fare tekerleği | Kamera modunu değiştir / yakınlaştır veya uzaklaştır |
| I / L / F / M | Ekipman / geliştirme ve yaşam / üretim / harita |
| F | Ekipman sekmesinde seçili yuvanın işlemi, erzakçıda mutfağa geçiş |
| Enter / Esc | Sohbete geç / açık paneli kapat, balıkçılık veya toplama işlemini iptal et, serbestken ayarları aç |

### Güçlü Atış ve karakter animasyonları

- **Hazırlık ve tam gerilme.** Yayın önünde daralan spiraller ve kıvılcımlar toplanır. Kiriş gerildikçe altın ve kızıl halkalar döner, yay kollarını ışık şeritleri sarar ve ok ucunda parlak bir çekirdek oluşur.
- **Bırakma ve uçuş.** Genişleyen şok dalgasına kısa bir ekran sarsıntısı eşlik eder. Çift sarmal iz okun rotasını takip eder. Çarpışmada ışık, duman ve kıvılcımlar yayılır.
- Efekt sunucunun kabul ettiği atışa bağlandı. Hızlı okların temasını bulmak için iki kare arasındaki yol kontrol ediliyor. Efekt ilave hasar vermiyor ve mana maliyetini veya bekleme süresini değiştirmiyor.
- Oduncu baltasına lifli ahşap sap, dövme çelik baş, keskin ağız, metal bilezik ve kama eklendi. İki elin kavrayışı ve gövde dönüşü yatay vuruşa uyarlandı. Talaş balta ağzından çıkıyor.
- Kasaplıkta diz çökme, öne eğilme, kısa bıçak hareketleri ve kesim anına bağlı parçacıklar eklendi.

### Dünya, kale ve performans

- Toprak, çakıl, kaya, ağaç kabuğu, kale duvarı, döşeme, ahşap ve çatılarda yüzey ayrıntıları yenilendi. Fotoğraf tabanlı PBR dokuları oyunla gelir. Eksik haritalar için prosedürel yedekler eklendi.
- Kıyıda koyu yeşil ve lacivert su, farklı yönlerde dalgalar, köpük ve bakış açısına bağlı yansımalar kullanılıyor. Bulutlu gökyüzü, pus ve ıslak yüzeyler birlikte ayarlandı.
- Hareket sırasında karakterin sırtındaki ışık titremesini azaltmak için gölge kamerası doku ızgarasına hizalandı. Fener yanından geçişte çarpışma sınırları ve kenardan kayma düzeltildi.
- Kale kapısındaki mazgallar altlarındaki taş yüzeylere oturtuldu. Sancak askıları duvara, flama ipinin uçları direklere hizalandı.
- Tekrarlanan bitki ve kaya çizimleri gruplandı. Arazi ve doku hazırlığının bir bölümü arka plan iş parçacıklarına taşındı. Ortak PBR kaynakları tekrar kullanılıyor.

### Menü ve harita

- Açılıştaki fazladan karakter oluşturma adımı kaldırıldı. Ekipman, Geliştirme ve Yaşam, Üretim, Ayarlar ve Harita aynı üst sekmeli arayüzde buluştu.
- Haritanın arka planı arazi yüksekliği, kıyı, patika ve kale planından üretiliyor. Oyuncular, düşmanlar, kuzular ve kesilebilir ağaçlar bu plan üzerinde gösteriliyor.
- Tuş ipuçları atamalara göre güncelleniyor. Metin yazarken ve yeni tuş seçerken oyun kısayolları devreye girmiyor.

### Kurulum

GitHub’ın **Source code (zip)** veya **Source code (tar.gz)** arşivini çıkarın. İçindeki **v0.1.116** klasöründe **oyunu-ac.cmd** dosyasını çalıştırın. Node.js 22 veya daha yeni bir LTS sürümü ve npm gerekir. Önceki sürümdeki yerel dünya kayıtları otomatik aktarılmaz.

---

## Önceki sürümlerin değişiklikleri

Aşağıdaki eski sürüm notları o dönemin tuşlarını içerir. Güncel tuşlar için [varsayılan kontrollere](#varsayılan-kontroller) bakın.

### v0.1.113

#### v0.1.112’den sonra neler değişti?

##### Wolfmark ve hareket
- Ana karakter Wolfmark ile değiştirildi. Model yaklaşık 1,85 oyun birimine ölçeklendi. Özgün kıyafeti, malzemeleri ve dokuları korundu. Renkli dokular sRGB olarak işleniyor.
- WASD veya yön tuşlarıyla yürüyün. Koşmak için Shift’i basılı tutun. Kaçınma Ctrl’ye taşındı. Ekrandaki tuş ipuçları ve yardım metinleri güncellendi.
- Yürüme hızı saniyede 2, koşma hızı 5 birim. İstemci ve sunucu aynı hızları kullanıyor. Çömelme ve savunma sırasında hız sınırları korunuyor.
- Bekleme, yürüme ve koşma arasında 0,2 saniyelik geçişler eklendi. Adım ritmi alınan mesafeye göre ayarlanıyor. Yürüyüşten koşuya geçerken adım döngüsü devam ediyor.
- Ayak kaymasını azaltmak için yere basan ayak temas süresince sabitleniyor. Dizler ve ayak bilekleri zeminin eğimine uyum sağlıyor. Kalça, gövde ve kollar adımlarla birlikte hareket ediyor.
- Karakter hareket yönüne yumuşak dönüyor. Tuşu bıraktığınızda sunucudan gelen küçük konum düzeltmelerinin karakteri ters yöne çevirmesi giderildi. Üçüncü şahıs kamera takibi ve çarpışma sistemi korundu.

##### Silahlar ve aletler
- Parmak eklemleri ve avuç içi tutuş noktaları eklendi. Bilek ve dirsek açıları kabzanın konumuna göre hesaplanıyor.
- Yay tutuşu ile kirişi çeken elin hareketi yeniden düzenlendi. Okun arkası kirişi takip ediyor. Nişan alırken üst gövde ve bacaklar ayrı hareket ediyor.
- Avcı bıçağının boyu, tutuş açısı ve gövdeye uzaklığı ayarlandı. Odun keserken iki el de balta sapını takip ediyor.

##### Balıkçılık
- Olta iki elle tutuluyor. Geri savurma, ileri atış, bekleme ve çekme hareketleri birbirine bağlandı. Geri savurma sırasında oltanın başa çarpmasını önlemek için açı düzeltildi.
- Misina hareket boyunca oltanın ucundan çıkıyor. Şamandıraya uzanan bölümün sarkması olta hareketine göre güncelleniyor.

##### Kıyı ve aydınlatma
- Kıyıya hareketli dalgalar ve köpük eklendi. Su yüzeyindeki yansımalar ve kıyı aydınlatması yenilendi.
- Gökyüzü, ortam ışığı, gölgeler ve bitki örtüsü güncellendi. Destekleyen ekran kartlarında görüntünün ışık ve renk işlemesi son aşamada yapılıyor.

##### Testler
- Ayak teması, dönüşler, silah tutuşu, ok ile kirişin hizası ve misinanın çıkış noktası için otomatik kontroller eklendi. Dört yönde yürürken ve koşarken duruş yönü de sınanıyor.

### v0.1.112

- Kıyıya en fazla 2 metre uzaktan veya suyun içinden olta atılabiliyor. Şamandıra menzili 2,5–5,5 metre.
- Balık 10–60 saniyede vuruyor. Çekiş göstergesi sağa ve sola gidip geliyor.
- Olta, L menüsündeki yaşam becerisi aletlerine taşındı. Eski çanta ve depo kayıtları girişte dönüştürülüyor. Erzakçı Selim oltayı onarabiliyor.
- Okların hedefin içinden geçmesine yol açan isabet sorunları düzeltildi. Yayın yürüyüşteki açısı ve çekişte iki elin konumu güncellendi.
- Pelerinin yürürken kararmasını azaltmak için kumaşın gölgelendirmesi düzenlendi.

## Windows’ta otomatik sunucu

Windows 10/11, Node.js 22 veya daha güncel bir LTS sürümü ve npm gerekir. İlk kurulum internet bağlantısı gerektirebilir.

1. GitHub Releases sayfasından **Source code (zip)** veya **Source code (tar.gz)** arşivini indirip kalıcı, yalnızca kendi hesabınızın yazabildiği bir klasöre çıkarın. İçindeki `v0.1.116` klasöründe `otomatik-sunucu.cmd` ile `oyunu-ac.cmd` birlikte bulunur.
2. `otomatik-sunucu.cmd` dosyasına çift tıklayıp **1** seçin. Oyun sunucusu şimdi ve her Windows oturum açılışında arka planda başlar. Beklenmedik kapanmada yaklaşık 15 saniye içinde yeniden denenir.
3. Tarayıcıda oynamak için `oyunu-ac.cmd` dosyasını çalıştırın. Açık oyun dünyası otomatik bulunur.
4. Kaldırmak için aynı kurucuda **2** seçin. Açık oyun Windows oturumu kapanana kadar çalışabilir. Kayıtlar korunur. Klasörü taşımadan veya başka bir sürüme geçmeden önce kaldırın.

Bu seçenek her bilgisayarda ayrı bir yerel dünya çalıştırır. Birlikte oynamak için yalnızca ev sahibi sunucu açmalı, diğer oyuncular davet bağlantısını kullanmalıdır. LAN paylaşımı için `lan-ac.cmd` kullanın. Hamachi kullanacaksanız otomatik başlatmayı kaldırıp Windows oturumunu kapatıp açtıktan sonra `hamachi-ac.cmd` çalıştırın.

## Balıkçılık ve kasaplık

- Fındıklı kıyısında balıkçılık eklendi. Üçüncü dalıştan sonra E, Boşluk veya sol tıkla çekiş yapılabilir. Balıkçılık seviyesi, XP ve av sayıları kaydedilir.
- Erzakçı Selim sudak için 20, istiridye için 10, yosun için 3 ve Ham Post için 8 altın ödüyor.
- Kasaplıkta her 2 kuzu eti için 1 Ham Post kazanılır. Tek kalan etin payı sonraki kesime aktarılır.
- v0.1.110’daki kıyı, çevre ışığı, karakter ve yüzey güncellemeleri korundu.

Kuzey kıyısında suya dönüp Space ile olta atın. Üçüncü dalıştan sonra Space ile çekin. Esc ile iptal edebilirsiniz.

## Fındıklı’da yeni görünüm

- Fındıklı Kalesi’nde taş, ahşap ve metal yüzeyler yenilendi. Islak zeminler gökyüzünü ve dağları yansıtıyor.
- Vadiye yeni çam ve huş silüetleri, rüzgârda salınan bitkiler, ışık huzmeleri ve havada süzülen tozlar eklendi.
- Avcıya işlemeli pelerin ve ok sadağı eklendi. Goblinlerin zırhı ve kuzuların yünü ayrıntılandırıldı.
- Karakter seçimi, pusula ve yetenek simgeleri yenilendi. Türkçe karakterleri destekleyen yazı tipleri pakete eklendi.
- Oynanış, kontroller ve kayıt biçimi korundu.

## Başlatıcılar

- Normal oyun için tek başlatıcı `oyunu-ac.cmd`. İlk kurulum ve oyun başlatma adımları bu dosyada birleştirildi.
- `lan-ac.cmd` ve `hamachi-ac.cmd` aynı başlatıcıyı ilgili ağ moduyla çalıştırıyor.
- `start-game.cmd`, eski yönlendirme sayfası ve kullanılmayan köylü listesi kaldırıldı.

## Kapı Ağası Enes ve ekran çözünürlüğü

- Kapı Ağası Enes artık Warden modeliyle görünüyor. Modelin boyu ve tabanı eski karaktere göre ayarlanıyor. Model yüklenemezse eski görünüm korunuyor.
- Oyun penceresini farklı piksel yoğunluğuna sahip bir ekrana taşıdığınızda görüntü çözünürlüğü pencere boyutu değişmese bile güncelleniyor. Piksel oranı en fazla 2 oluyor. Tarayıcı bu değeri bildirmezse oyun 1 kullanıyor.

## Odunculuk, erzak ve izometrik nişan

- İzometrik kamerada Boşluk ve Q seçili canlı hedefe yönelir. Otomatik hedef açıkken menzildeki düşman seçilir. Kuzu avlamak için önce kuzuya tıkla. Omuz kamerasında serbest nişan geçerlidir.
- Haritadaki turkuaz üçgenler kesilebilir huşları gösterir. Kesim bilgisi beliren beyaz gövdeli huşun yanında durup E ile kes. Kesim 3,2 saniye sürer, 1 enerji ve 1 balta dayanıklılığı kullanır, 18 Toplama XP kazandırır. Ağaç 90 saniye sonra yenilenir. L ile ilerlemeyi gör.
- Doğu kapısının iç tarafındaki Erzakçı Selim ile G üzerinden satış ve alet onarımı yapabilirsin.
- Kalede F ile 1 Kuzu Eti ve 1 Yeşil Odun kullanarak Kızarmış Pirzola pişir. 3 ile tükettiğinde 10 dakika boyunca %15 fazladan hasar verirsin. Etki üst üste birikmez.

## Hasan ve yetenekler · test sürümü

Görevler kaldırıldı. Hasan’ın yanında G ile atölye açılır. Avcıda temel saldırı ve Q yay, sağ tık ve R yan el bıçağı kullanır. Q ve R ayrı ayrı 4 saniyede yenilenir. Avcı E ile basılı hareket tuşlarının yönüne 6 metre atılır. Hareket tuşu basılı değilse ileri atılır. Normal atış ve Q için oklar kiriş bırakıldıktan sonra hedefe uçar. E bağımsız olarak 5 saniyede yenilenir. Kuzu cesedinin yanında E kasaplık yapar. L ile ilerlemene bakabilirsin.

Omuz kamerası yukarı bakarken zemine göre yaklaşır. Yay ve ok nişan yüksekliğini izler. Sağ tık ve R öndeki yakın hedeflere yönelir. Huşun kesilebildiği 4 metreden, E komutu 2,5 metreden görünür.

## İlk çalıştırma

Kaynak arşivini tamamen çıkarın. Node.js 22 veya daha yeni bir LTS sürümü ve npm kurulu olmalıdır. [Node.js indir](https://nodejs.org/en/download/)

`oyunu-ac.cmd` dosyasına çift tıklayın. İlk açılışta eksik paketler internet üzerinden otomatik kurulur. Tarayıcı açıldıktan sonra oyun boyunca komut penceresini açık tutun. Kapatmak için Ctrl+C kullanın.

## Yerel ağda oyun

Aynı Wi-Fi veya Ethernet ağında sadece ev sahibi `lan-ac.cmd` dosyasını çalıştırır. Ev sahibi otomatik açılan 127.0.0.1 sayfasını kullanır. Diğer oyuncular konsoldaki bağlantıyı #davet bölümüyle birlikte tarayıcıda açar. Kendi bilgisayarlarında sunucu başlatmazlar. İnternet üzerinden port yönlendirmesi gerekmez.

Oyun açıksa LAN aynı dünyayı paylaşır. İki sürüm açıksa istediğiniz yerel oyun adresinin portunu seçin. Örneğin `.\lan-ac.cmd --world=43227` komutuyla açık olan 43227 dünyasını paylaşabilirsiniz. Bu durumda iki pencereyi de açık tutun. Kayıtlar seçilen dünyada kalır. Farklı ağ kartları varsa `--ip=192.168.1.10` gibi kendi yerel adresinizi belirtin.

Yalnızca güvendiğiniz yerel ağlarda kullanın. Misafir Wi-Fi izolasyonu veya güvenlik duvarı bağlantıyı engelleyebilir. Her açılışta yeni bir davet üretilir.

## Hamachi ile birlikte oynama

Herkes Hamachi'yi açıp aynı özel ağa katılsın. Sunucu sahibi açık oyunu Ctrl+C ile kapatıp `hamachi-ac.cmd` dosyasını çalıştırsın. Ev sahibi otomatik açılan yerel sayfadan oynar. Arkadaşlar konsoldaki bağlantının tamamını (#davet kısmı dahil) tarayıcıda açar. Onların oyun dosyalarını kurması gerekmez.

Her açılışta davet yenilenir. Bağlantıyı yalnızca güvendiğiniz kişilerle paylaşın. Pencereyi açık tutun. Erişim engellenirse Windows Güvenlik Duvarı'nda yalnızca Hamachi bağdaştırıcısında gösterilen TCP portuna arkadaşlarınızın Hamachi IPv4 adreslerinden izin verin. Modemde port açmanız gerekmez. Normal açılış yerel kalır.

## Oynanış

[Güncel tuş listesi](#varsayılan-kontroller) · Esc ile ayarları açın. V ile kamera modunu değiştirin.

## Kayıt ve testler

Sunucu kayıtları bu klasördeki data/world-save.json dosyasında yerel olarak tutulur. Önceki sürümlerin kayıtları otomatik aktarılmaz.

~~~powershell
npm.cmd run build
node tests/fishing.mjs
node tests/controls.mjs
node tests/aim.mjs
node tests/shoulder.mjs
node tests/merged.mjs
node tests/session.mjs
node tests/movement.mjs
node tests/saves.mjs
node tests/hamachi.mjs
~~~

