# GARAGONCOLAS
OYUNUN YENİ ADI

RELEASE ATARKEN SAİMİN YERİ YAZMAYIN.

kardeşim yeni güncelleme yaparsanız versiyon ekleyip atın üstüne yüklemeyin

KANKA BİR ANDA ÇOK ÖZELLİK EKLEMEYİN KARIŞIYO AQ 
ÖNCE HARİTA VE OYNANIŞ EKLENTİSİ YAPIN SONRA LİFESKİL EKLERİZ 

ALLAH AŞKINA DOSYA ATMAYIN RELEASE OLARAK YÜKLEYİN 


## Güncel sürüm

[v0.1.116 oyun dosyaları ve başlatma talimatları](v0.1.116/README.md)

[Ayrıntılı değişiklikler ve varsayılan tuşlar](v0.1.116/README.md) · [GitHub sürümü](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.116)

## Kaynak arşivleriyle yayınlama

v0.1.116 için **Source code (zip)** veya **Source code (tar.gz)** arşivini çıkarın. İçindeki `v0.1.116` klasöründen `oyunu-ac.cmd` dosyasını çalıştırın. Node.js 22 veya daha yeni bir LTS sürümü ve npm gereklidir.

GitHub iki arşivi de sürüm etiketinin gösterdiği koddan oluşturur. Bu yöntemle yayınlarken sürüm klasörü ve güncel değişiklik günlüğü etikete dahil olmalıdır. Yayına ayrıca dosya eklemeyin.

## Harici ZIP kullanan eski yayın yöntemi

Yeni oyun dosyalarını [GitHub Releases](https://github.com/muaykut/Garagoncolas/releases) üzerinden paylaşın. Aşağıdaki örnekte `v0.1.104` sürümünden `v0.1.105` sürümüne geçiyoruz. Her seferinde son kararlı sürümden daha büyük, kullanılmamış bir sürüm numarası seçin.

1. **Sürümü hazırlayın.** Bilgisayarınızda güncel oyun klasörünün bir kopyasını oluşturun ve adını `v0.1.105` yapın. Değişikliklerinizi bu kopyaya uygulayın. Klasörün içinde `npm version 0.1.105 --no-git-tag-version` çalıştırın. Böylece `package.json` ve `package-lock.json` güncellenir. Oyunu açıp deneyin.
2. **ZIP oluşturun.** Oyun klasörünü `samininyeri-v0.1.105.zip` olarak sıkıştırın. ZIP’i açtığınızda `v0.1.105/package.json` yolunu görmelisiniz. Tüm oyun dosyalarını ekleyin. `node_modules`, `.git`, `.github`, `.env`, `.env.*` ve yerel kayıt dosyalarını (`world.json` dahil) dışarıda bırakın.
3. **[Yeni release sayfasını açın](https://github.com/muaykut/Garagoncolas/releases/new).** **Choose a tag** menüsüne `v0.1.105` yazıp yeni etiket oluşturun. **Target** olarak `main` seçin. Etiketin başında `v` bulunur, `package.json` içindeki sürüm ise `0.1.105` olmalıdır.
4. **Yayımlayın.** Başlığa sürüm numarasını ve kısa bir özet yazın. Açıklamaya değişiklikleri ekleyin. Hazırladığınız tek ZIP’i dosya ekleme alanına sürükleyin. Yükleme bitince **Set as a pre-release** kutusunu boş bırakıp **Publish release** düğmesine basın.
5. **[GitHub Actions sonucunu kontrol edin](https://github.com/muaykut/samininyeri/actions/workflows/release.yml).** Yeşil onaydan sonra `main` dalında yeni klasörü ve yukarıdaki güncel sürüm bağlantısını kontrol edin. Otomasyon eski sürüm klasörünü kaldırır. Önceki release’ler korunur.

**Aktarım başarısız olursa** Actions sayfasında başarısız çalışmayı açıp `promote` adımındaki hatayı okuyun. ZIP’in klasör yapısını ve sürüm numarasını kontrol edin. Gerekirse release’i düzenleyip hatalı ZIP’i değiştirin. Kaydettikten sonra otomasyon başlamazsa Actions sayfasından **Run workflow** ile `main` dalında yeniden çalıştırın. Taslaklar ve ön sürümler aktarılmaz.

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

[Garagoncolas v0.1.114](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.114)

**Güçlü Atış artık yay gerilirken başlayıp hedefe çarptığında sona eren dört aşamalı bir efekte sahip.** Bu sürümde kale ve kıyı görünümü, odunculuk ve kasaplık animasyonları, harita ve tuş atamaları da yenilendi.

### Önce bu tuşlara bakın

- **I** ekipman ve çantayı, **M** haritayı açıp kapatır. **L** geliştirme ve yaşam becerilerini açar. **Tab**, **B** ve **K** artık panel açmaz.
- **Esc → Ayarlar → Tuş atamaları** bölümünde bir tuşa tıklayıp yenisini seçin. Çakışmalar uyarıyla gösterilir. Esc bekleyen atamayı iptal eder. **Varsayılan Tuşlar** kayıtlı düzeni sıfırlar. Atamalar tarayıcıda saklanır.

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

### v0.1.113

[Garagoncolas v0.1.114](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.113)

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

[Garagoncolas v0.1.112](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.112)

- Kıyıya en fazla 2 metre uzaktan veya suyun içinden olta atılabiliyor. Şamandıra menzili 2,5–5,5 metre.
- Balık 10–60 saniyede vuruyor. Çekiş göstergesi sağa ve sola gidip geliyor.
- Olta, L menüsündeki yaşam becerisi aletlerine taşındı. Eski çanta ve depo kayıtları girişte dönüştürülüyor. Erzakçı Selim oltayı onarabiliyor.
- Okların hedefin içinden geçmesine yol açan isabet sorunları düzeltildi. Yayın yürüyüşteki açısı ve çekişte iki elin konumu güncellendi.
- Pelerinin yürürken kararmasını azaltmak için kumaşın gölgelendirmesi düzenlendi.

### v0.1.111

- [Windows otomatik sunucu kurucusu](https://github.com/muaykut/Garagoncolas/releases/download/v0.1.111/otomatik-sunucu.cmd) eklendi. [Kurulum ve kaldırma](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.111)

[Garagoncolas v0.1.111](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.111)

- Fındıklı kıyısında balıkçılık eklendi. Üçüncü dalıştan sonra E, Boşluk veya sol tıkla çekiş yapılabilir. Balıkçılık seviyesi, XP ve av sayıları kaydedilir.
- Erzakçı Selim sudak için 20, istiridye için 10, yosun için 3 ve Ham Post için 8 altın ödüyor.
- Kasaplıkta her 2 kuzu eti için 1 Ham Post kazanılır. Tek kalan etin payı sonraki kesime aktarılır.
- v0.1.110’daki kıyı, çevre ışığı, karakter ve yüzey güncellemeleri korundu.

### v0.1.110

[Garagoncolas v0.1.110](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.110)

- Fındıklı Kalesi’nde taş, ahşap ve metal yüzeyler yenilendi. Islak zeminler gökyüzünü ve dağları yansıtıyor.
- Vadiye yeni çam ve huş silüetleri, rüzgârda salınan bitkiler, ışık huzmeleri ve havada süzülen tozlar eklendi.
- Avcıya işlemeli pelerin ve ok sadağı eklendi. Goblinlerin zırhı ve kuzuların yünü ayrıntılandırıldı.
- Karakter seçimi, pusula ve yetenek simgeleri yenilendi. Türkçe karakterleri destekleyen yazı tipleri pakete eklendi.
- Oynanış, kontroller ve kayıt biçimi korundu.

### v0.1.109

[Garagoncolas v0.1.109](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.109)

- Fındıklı kıyısı için yeni bir karakter seçim ekranı hazırlandı. Pusula ve yetenek çubuğu yenilendi.
- Vadiye sonbahar renkleri, meydana savrulan yapraklar ve kale kapısına flamalar eklendi.
- Çevre ışığı, yumuşak gölgeler ve zemin dokularının filtreleme ayarları güncellendi.

### v0.1.108

[Garagoncolas v0.1.108](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.108)

- Normal oyun için tek başlatıcı `oyunu-ac.cmd`. İlk kurulum ve oyun başlatma adımları bu dosyada birleştirildi.
- `lan-ac.cmd` ve `hamachi-ac.cmd` aynı başlatıcıyı ilgili ağ moduyla çalıştırıyor.
- `start-game.cmd`, eski yönlendirme sayfası ve kullanılmayan köylü listesi kaldırıldı.

### v0.1.107

[Garagoncolas v0.1.107](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.107)

- Kapı Ağası Enes artık Warden modeliyle görünüyor. Modelin boyu ve tabanı eski karaktere göre ayarlanıyor. Model yüklenemezse eski görünüm korunuyor.
- Oyun penceresini farklı piksel yoğunluğuna sahip bir ekrana taşıdığınızda görüntü çözünürlüğü pencere boyutu değişmese bile güncelleniyor. Piksel oranı en fazla 2 oluyor. Tarayıcı bu değeri bildirmezse oyun 1 kullanıyor.

### v0.1.106

[Garagoncolas v0.1.106](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.106)

- Yerel oyuncunun Warden modeli için gölge, doku renk uzayı ve anizotropi ayarlarını yöneten ortak GLB yükleyicisi eklendi.

### v0.1.105

[Kararlı sürüm ve oyun paketi](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.105)

- Omuz kamerası araziye göre karaktere yaklaşır. Yukarı nişan açısı 60 dereceyle sınırlandı.
- Yay, ok ve karakterin duruşu nişan yüksekliğini izler. Sağ tık ve R öndeki yakın hedeflere yönelir.
- Huşların turkuaz kuşağı ve gösterge çubuğu kaldırıldı. Kesim bilgisi 4 metrede, E komutu 2,5 metrede görünür.
- Kamera ve saldırılar için yeni testler eklendi.

### v0.1.104

[Oyun dosyaları ve başlatma talimatları](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.104)

- Avcı tek oynanabilir sınıf oldu. Yay atışları, okçu duruşu, sağ tık ve R ile bıçak saldırıları, E ile yönlü atılma ve yetenek süreleri güncellendi.
- İzometrik kamerada otomatik hedefleme eklendi. Omuz kamerasında oklar nişangâhı izliyor. Kafa isabetleri 2 kat, kalp isabetleri 1,5 kat hasar veriyor.
- Görevler kaldırıldı. Demirci Hasan’ın modeli yenilendi ve köy kapısına Kapı Ağası Enes eklendi.
- Kuzu avı ve kasaplığın yanında odunculuk eklendi. Haritada turkuaz üçgenlerle işaretlenen 25 huş ağacı kesilebiliyor.
- Erzakçı Selim malzeme satın alıyor ve aletleri onarıyor. Kızarmış Pirzola 10 dakika boyunca %15 ek hasar sağlıyor.

### v0.1.103

[Oyun dosyaları, LAN ve Hamachi bağlantı talimatları](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.103)

- Yerel ağ için `lan-ac.cmd` eklendi. Ev sahibi açık dünyayı seçerek LAN ve Hamachi oyuncularını aynı oturumda buluşturabilir.
- Hamachi üzerinden davet bağlantısıyla aynı dünyaya katılma eklendi. Her oturum için yeni bağlantı üretiliyor. Normal başlatıcı yerel çalışmaya devam ediyor.
- Karakter hareketleri, silah tutuşu ve saldırı animasyonları güncellendi. Animasyon hesaplarının bir bölümü ayrı bir iş parçacığına taşındı.
- Envanter ve ekipman tek ekranda birleşti. Takılan eşya kendi yuvasında görünüyor. Çantadan eşya silinebiliyor. Ağırlık ve çanta sınırı kaldırıldı.
- Gelişim ve yaşam becerileri aynı sayfada toplandı. Üretim ekranı ve ekipman arayüzü yenilendi. Merkez pazar kaldırıldı.
- Harita sınırları düzenlendi, düşman sayısı azaltıldı ve şehir içinde toplanabilir kaynak oluşumu engellendi.
- Kayıt, yeniden bağlanma, hareket ve çok oyunculu oturum kontrolleri için testler eklendi.

### v0.1.102

[Bu güncellemenin oyun dosyaları](https://github.com/muaykut/Garagoncolas/releases/tag/v0.1.102)

- Fındıklı meydanı ve vadi aynı oyun oturumunda birleşti. Karakter seçimi, sınıf ekipmanları, sahil devriyesi, kaynak toplama ve üretim aynı dünyada çalışıyor.
- Esc → Ayarlar → Oynanış bölümüne Omuz kamerası ve İzometrik seçenekleri eklendi. V ile oyun sırasında geçiş yapılabiliyor. Tarayıcı son seçimi hatırlıyor.
- Omuz kamerasında serbest nişan, blok, zıplama ve çömelme kullanılabiliyor. İzometrik modda sol tık yürütüyor veya hedef seçiyor, Boşluk saldırıyor. Otomatik hedef seçimi kapatılabiliyor.
- Menzilli saldırılarda sunucu merminin izlediği yolu kontrol ediyor. Silahı çıkarınca karakterin görünümü ve saldırı değerleri güncelleniyor.
- Yüzey dokuları oyun paketine alındı. Gereksiz hareket mesajları, kapalı panellerin güncellemeleri ve kamera dışındaki yaratıkların animasyon işlemleri azaltıldı.

### v0.1.101

- Saimin Vadisi’ne üç sürü ve toplam 12 kuzu eklendi. Kuzular otluyor, geziniyor ve saldırıdan kaçıyor. Otlaklar haritada işaretlendi.
- Toplama ve kasaplık eklendi. E ile tamamlanan işlem Kuzu Eti, Toplama deneyimi ve düşük olasılıkla Saf Yaşam Özü veriyor. Hareket, hasar veya iptal durumunda enerji ve bıçak dayanıklılığı korunuyor.
- L ile açılan Yaşam Becerileri paneline derece, deneyim, ustalık ve işlenen kuzu sayısı eklendi. Enerji ve bıçak dayanıklılığı oyun ekranında görünüyor.
- İlerleme mevcut oyuncu kayıtlarına eklendi. Aynı cesetten iki kez ürün alınmasını önleyen sunucu kontrolü ve yeniden yükleme testleri eklendi.

### v0.1.1

- Three.js oyun dosyaları, karakter modeli, yüzey dokuları ve tarayıcı testleri eklendi.
