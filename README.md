
garagoncolas.tail2d3f63.ts.net


# Garagoncolas · v0.1.121

## Değişiklik günlüğü

### v0.1.121

- Canavarlardan ve başarılı kasaplık, odunculuk, madencilik, balıkçılık veya üretim işlemlerinden %2 olasılıkla 1 Mana Parçası çıkar. Canavar ganimetini G ile topla. Meslek bonusu çantada yer varsa doğrudan eklenir.
- Canavarlar ayrı zamanlarda bekler ve doğuş noktaları çevresinde farklı yön, hız ve mesafelerde dolaşır.
- Yön seçip Shift’e çift basınca karakter kaçınır. Shift basılıyken koşar. Çevik Atılma E tuşundadır.

- 1–4. seviye normal canavarlar yalnızca hasar verene karşılık verir. 5. seviyeden itibaren normal canavarlar ve her seviyedeki Elitler görüşte saldırır. İsimlikler tehlikeyi renk ve simgeyle gösterir. Hedef köye girince veya takip sınırını aşınca canavar doğduğu yere döner.
- Canavarların ekipman düşürme ihtimali %25 olarak kaldı. Düşen ekipmanların %55’i Sıradan, %30’u Seçkin, %13’ü Nadir ve %2’si Kadim. Destansı ve Efsanevi henüz düşmüyor.
- Yeni parçaların temel eşya gücü Sıradan için 2, Seçkin için 5, Nadir için 7–9 ve Kadim için 15–21 oldu. Önceden edinilen parçalar korundu.
- G ile ganimeti açıp tekrar G ile tümünü alabilirsin. Tek bir eşya almak için satırına tıkla. Pencere kısayolları düğmelerde gösteriliyor.
- Esc açık pencereyi kapatır. Menü değiştirirken ayarların yeniden açılmasını önlemek için kamera kilidinin bırakıldığı an ile Esc işlemi ayrıldı.
- Nadirlik dağılımı ve güç sıralaması için testler eklendi. Envanter ve kayıt testleri hesap tabanlı girişe uyarlandı.

#### Madencilik

- Fındıklı haritasında 4 Bakır, 3 Demir, 1 Gökdemir ve 1 Kadim olmak üzere 9 damar bulunur. Damarlar şehir dışında doğal kayaların yakınında, birbirinden en az 24 metre uzakta yer alır. Parıltılar yaklaştığında görünür. M ile haritayı açıp renkli elmasları takip edebilirsin.
- Her karakter 100 dayanıklılığa sahip Temel Kazma ile başlar. Bakır için Acemi 1, Demir için Acemi 3, Gökdemir için Acemi 6, Kadim için Acemi 10 gerekir. L ile madencilik seviyeni ve ustalığını görebilirsin.
- Damara 2,5 metre yaklaş ve E ile kazmaya başla. Hareket etmek, zıplamak, hasar almak veya Esc tuşuna basmak kazımı iptal eder. İptal edilen kazım enerji veya dayanıklılık tüketmez.
- Her damar yalnızca kendi cevherini ve Ham Taş verir. Ustalık arttıkça verim, çift ürün şansı ve enerji tasarrufu artar. Cevherleri Erzakçı Selim’e satabilir ve kazmanı orada onarabilirsin.
- Kazım sırasında damarı sunucu kilitler. Tükenen damarların yeniden doğma süreleri, meslek ilerlemesi ve kazma dayanıklılığı kaydedilir.

### v0.1.120

#### Parpali ve Halyomorpha halys

- Goblinlerin yerini altı eklemli bacağı, desenli kanatları ve delici hortumuyla Parpali aldı. 60 rastgele ve 8 sabit doğma noktası ile normal düşmanların savaş ve ganimet dengesi korundu.
- Kıyı Ovası’ndaki dört noktaya kalkan sırtlı, halkalı antenli Halyomorpha halys (kahverengi kokarca) eklendi. Öldükten sonra kendi doğma noktasına döner.
- Her iki tür de ilk doğuşta ve her yeniden doğuşta %10 olasılıkla elit olur. Elitlerin boyutu normalin 1,8 katı, maksimum canı ve saldırı gücü 1,5 katıdır. Bu artışlar yeniden doğdukça birikmez.
- Elitler obsidiyen, bordo ve antik altın renkleriyle ayırt edilir. İki tür de sessizdir ve canı bittiğinde ölüm animasyonu olmadan hemen kaybolur.

#### Okçuluk ve hedefleme

- Parpali ilk modelin dörtte birine küçültüldü. İki türün gövde, kanat ve bacak isabet alanları modelin boyutuna, yönüne ve arazi eğimine uyarlandı.
- Normal oklar ve Güçlü Atış artık iki konum arasındaki yol boyunca sınanıyor. İlk temas eden hedefe tek kez hasar uygulanıyor. Baş, kalp ve gövde hasar ayrımı korunuyor.
- İzometrik kamerada **Space** ile otomatik saldırı, hedefin boyutuna göre nişan alıyor. Seçim halkası, seviye etiketi ve can çubuğu da boyuta uyuyor.

#### Ganimet ve harita

- Canavarlardan düşen tüm ekipman ve altınların süresi **45 saniye** oldu. İlk 30 saniye yalnızca canavarı öldüren oyuncu, son 15 saniye diğer oyuncular da ganimeti alabilir.
- **G** ile ganimeti açmak veya bir kısmını almak süreyi uzatmaz. Süre dolunca kalan ganimet ve efekti silinir, açık ganimet penceresi kapanır.
- **M** haritasında yakındaki düşmanların işaretçileri ölüm bildirimi gelir gelmez kaldırılıyor. Harita kapalıyken işaretçiler güncellenmiyor.

#### Görüntü ve performans

- Kitin kabuğunda damar, girinti ve yüzey parlaklığı için ayrı PBR haritaları kullanılıyor. Halyomorpha halys’in yüksek çözünürlüklü kalkan dokuları Web Worker ile hazırlanıyor.
- Uzakta duran yaratıklar toplu çiziliyor. Yakın ve uzak modeller ortak kaynakları kullanıyor. Ok çarpışma hesaplarında geçici nesneler yeniden kullanılıyor.

### v0.1.119

#### LAN bağlantısı ve karakter seçimi

- LAN üzerinden karakter oluştururken ve mevcut karakterle giriş yaparken parolanın oyun sunucusuna iletilmemesi düzeltildi.
- **Esc** menüsünden **Karakter seçimine dön** seçeneğini kullandığında karakterin yeniden listelenir. Aynı anda birden fazla dünya açıksa her dünya kendi karakter listesini gösterir.
- LAN ve Hamachi üzerinden karakter listesini görmek için geçerli bir davet gerekir. Liste yüklenemediğinde artık “Karakter listesi alınamadı.” uyarısı gösterilir.

#### Testler

- Node.js testlerini çalıştırmak için `npm test` komutu eklendi. Bağlantı ve kayıt testleri güncel parola kurallarına ve karakter kayıt biçimine uyarlandı.
- Düşmana vurduktan sonra karakter seçimine dönmeyi ve aynı karakterle yeniden giriş yapmayı denetleyen ayrı bir Playwright testi eklendi (`node tests/roster-return.js`).

### v0.1.118

#### Canavar ganimetleri

- Canavarın düştüğü yere 3 metre yaklaşarak **G** ile ganimeti açabilirsin. Eşyaları ve altını ayrı ayrı seçebilir veya **Tümünü Al** ile toplayabilirsin. Çantaya sığmayan ekipman yerde kalır. **Esc** ile veya 4,5 metreden fazla uzaklaşarak pencereyi kapatabilirsin.
- Her canavar altın bırakır. Ayrıca %25 olasılıkla zırh, kask, ayakkabı, kolye veya küpe düşer. Düşen ekipmanların **%90’ı Nadir, %10’u Kadim** olur. Canavarlar artık iksir, et, deri ve diğer malzemeleri bırakmaz. Kuzu kasaplığı, odunculuk ve balıkçılık ödülleri korunur.
- Canavardan düşen ekipman ve altınları ilk 30 saniye yalnızca canavarı öldüren oyuncu alabilir. Sonraki 15 saniye diğer oyuncular da alabilir. Nadirliği ne olursa olsun 45 saniye içinde alınmayan ganimet, yerdeki efektiyle birlikte kaybolur. Sunucu mesafeyi, sahipliği ve çanta kapasitesini denetler, aynı eşyanın iki kez alınmasını engeller.
- Yerdeki parlama, kalan en nadir eşyaya göre değişir. Altı nadirlik için ayrı efektler hazırlandı. Efsanevi ve Kadim efektlerini denemek için oyun adresinin sonuna `?ganimet=efsanevi` veya `?ganimet=kadim` ekleyebilirsin. 20 saniyelik önizleme eşya üretmez.

#### Envanter ve satış

- Türe, birim satış fiyatına ve eşya gücüne göre sıralama eklendi. Ölçütü veya yönü değiştirdiğinde sıralama hemen uygulanır. Filtreli sıralama diğer sekmelerdeki eşyaların yerini korur.
- Türkçe eşya kartları takılı ekipmanla karşılaştırma yapar. Güç farkını, kazanılan ve kaybedilen özellikleri, birim fiyatı ve yığın toplamını gösterir.
- Erzakçı Selim’de ekipman fiyatları nadirliğe, yuvaya ve geliştirme seviyesine göre hesaplanır. Kadim eşyalarda ve 100 altın veya üzerindeki satışlarda onay istenir. Kuşanılmış ve kilitli eşyaların satışı engellenir.
- Satış ve ganimet işlemleri kayda hemen yazılır. Okunamayan yerel kayıtların üzerine yazılması önlenir.

#### Kamera ve kontroller

- Omuz kamerasında oyuna giriş ve menüden dönüşte nişangâhın kaybolması düzeltildi. Alt ile serbest bakış kaldırıldı. İmleç için **X**, kamera değiştirmek için **V** kullanılır.
- Kaçınmanın varsayılan tuşu **Z** oldu. **G** yakın etkileşimlerde ve ganimet toplamayı başlatırken kullanılır. **R** hançer saldırısına ayrıldı.

### v0.1.117

v0.1.117: Çoklu platform desteği, web yayın hazırlığı ve proje yapısı düzenlemesi

- **Windows, macOS ve Ubuntu desteği:** Oyun artık üç işletim sisteminde de doğrudan `npm` komutlarıyla (`npm start`, `npm run start:lan`, `npm run start:hamachi`) başlatılabiliyor. Windows için cmd komutları ile de sorunsuz bir şekilde aynı şekilde çalıştırmaya devam edebilirsiniz.

- Windows, macOS ve Ubuntu'da tek standartla çalışması için `package.json` içine `engines` (`node >=22`) ile `start`, `start:lan`, `start:hamachi` ve `start:web` scriptleri eklendi.
- `launch-game.mjs` güncellendi:
  - Tarayıcı açma fonksiyonu (`openGame`) platforma duyarlı hale getirildi (Windows: `rundll32.exe`, macOS: `open`, Linux: `xdg-open`).
  - Node.js 22+ sürüm kontrolü kodun başına taşındı.
  - Çoklu dünya seçim hata mesajı `.cmd` yerine `npm run start:lan -- --world=...` olacak şekilde güncellendi.
- Render.com gibi platformlarda doğrudan web üzerinden yayınlanabilmesi için `server/server.mjs` dosyasına `dist/` klasörünü sunan yapı eklendi.
- Proje dosyaları versiyon klasörü içinden çıkarılarak doğrudan repo ana dizinine (root) taşındı.
- `README.md` dosyası v0.1.117 değişiklikleri ve yeni `npm` tabanlı kurulum/çalıştırma adımlarıyla güncellendi.

### v0.1.116

- Moloz Mustafa’nın yarım bıraktığı.

### v0.1.115

- **Esc → Ayarlar** bölümüne V-Sync ve maksimum FPS seçenekleri eklendi. Varsayılan olarak V-Sync açık ve oyun içi FPS sınırı kapalı. Sınırsız, 30, 60, 120, 144 veya 240 FPS seçebilir ya da 15–1000 arasında bir değer girebilirsiniz. 0 ve boş alan sınırı kaldırır.
- V-Sync kapatıldığında oyun bağımsız zamanlayıcı kullanır. Tarayıcı, ekran ve sürücü gösterilen kare hızını sınırlayabilir. **Varsayılan Tuşlar / Ayarlar** tuş atamalarını ve kare hızı tercihlerini sıfırlar.
- İzometrik modda **Space**, yakındaki en yakın geçerli hedefe saldırır. **M** haritasında yakın çevredeki canlı hedefler gösterilir. Harita kapanınca işaretçi güncellemeleri durur.
- Otlaklarda toynak izleri, nemli toprak, yonca ve rüzgârda hareket eden çimen kümeleri eklendi.
- Sekme gizlendiğinde istemci çizimi durur. Sabit nesnelerin GPU’ya tekrar gönderilmesi ve animasyon hesaplarında geçici bellek kullanımı azaltıldı.
- Kullanılmayan eski yüzey üretim işçisi ve muhafız animasyon modülü kaldırıldı. Mevcut modeller ve dokular korundu.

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

## Kurulum ve çalıştırma

Node.js 22 veya daha yeni bir LTS sürümü ve npm gerekir. [Node.js indir](https://nodejs.org/en/download/)

Terminali **v0.1.117** klasöründe açıp aşağıdaki komutları çalıştırın (Windows, macOS ve Ubuntu'da aynı şekilde çalışır):

```bash
npm ci                # Sadece ilk kurulumda
npm start             # Oyunu başlatmak için
npm run start:lan     # Yerel ağda (LAN) paylaşmak için
npm run start:hamachi # Hamachi ile paylaşmak için
