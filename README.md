# Garagoncolas · Muhafız Adası

Windows x64 ve Node.js 22.12+ ile çalışır. Klasörü tümüyle çıkarıp `start.cmd` dosyasını açın. CMD’de aynı klasörden `npm run dev` de kullanılabilir. İlk boş adres 127.0.0.1:5179 ile 5199 arasında seçilir. Tarayıcı otomatik açılır. Durdurmak için terminalde Ctrl+C kullanın.

Demo ana oyuna bağlanmaz. Sunucu ve oyun dosyaları yereldir. Hesap ve veritabanı gerekmez. Karakter, çanta ve savaş durumu bellekte tutulur. Sayfa yenilenince iskeleden yeni bir oturum başlar.

## Oynanış

- Wolfmark antik taş iskelede başlar. Shift + W ile kuzeye koşun. Merdivenler iki kare sahanlıktan geçerek düz ilerler. Kemerden sonra galerinin iç duvarlarına kadar yürüyebilirsiniz.
- WASD hareket, fare bakış, tekerlek yakınlaştırma, V kamera, X omuz modunda imleç. İlk fare kilidi için sahneye tıklayın. Tarayıcı ESC ile kilidi kaldırırsa sonraki tıkta yeniden yakalanır.
- Sol tık normal ok, Q güçlü atış, E çevik atılma, R keskin darbe. Sağ sürükleme kamerayı döndürür.
- I envanter, M harita, L geliştirme, F10 ayarlar, ESC açık paneli kapatır.
- Tarcıt desenli mozaiğin dış kenarına adım attığınızda tahttan kalkar ve merkeze sıçrar. Altın halka 2,4 saniyede 35 metreye ulaşır ve galeri duvarına kadar ilerler. Yerde yakalanırsanız 55 can kaybedip 3 metreye kadar geri itilirsiniz. Space ile zıplayın, Z ile kaçının veya E ile atılın. İzometrik kamerada dalga geçince Space yeniden otomatik hedefli ok atar.
- Tarcıt 1200 canla savaşır. İlk dalganın ardından en yakın oyuncunun peşine düşer. Kutsal Hücum sırasında şeritten ve bitiş çemberinden çıkın. Rünlü Savuruş dalgasını yana kaçarak veya zamanında atılarak aşın. Gök Kılıçları için ilk çarpmadan önce 1,9 saniyeniz var. Dokuz işaretli çemberden uzaklaşın. İsabet 0,45 saniye sersemletir. Tarcıt yakındayken aralarda kılıcını da kullanır. Herkes arenadan çıktığında karşılaşma sıfırlanır.
- FPS sınırı ve V-Sync ayarları F10 menüsündedir. Adrese `?perf=1` eklenince tarayıcı konsolunda `window.saimPerf` görüntülenebilir.

## Teknik notlar

0.1.120 istemci modülleri, Wolfmark LOD modeli ve malzemeleri yerel kopyadır. Ada geometrisi, ışık ve mozaik `src/valley/island*.js`, ortak rota ve çarpışma `src/valley/path.js`, oturumlar ve savaş `server/demo.mjs` içindedir. Dünya birimi metredir. Su 0, iskele 1,5, kaya kemeri geçişi 8, orta sahanlık 22, kapı 32, zemin 35 ve gotik tahtın kule tepesi yaklaşık 54,5 metredir. Dış çap 120 m’dir. Yürüyüş sınırını galerinin 48 duvar bölümü belirler.

`npm run build` dağıtımı üretir. Kaynak değişirse başlatıcı dağıtımı yeniler. `node --test tests/*.mjs` yerel testleri çalıştırır. Windows x64 bağımlılıkları klasöre dahildir. Başka platformda Node.js ile `npm ci` çalıştırarak bağımlılıkları yenileyin.
