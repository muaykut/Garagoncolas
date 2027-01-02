# Garagoncolas · Muhafız Adası

- Tarcıt desenli mozaiğin dış kenarına adım attığınızda tahttan kalkar ve merkeze sıçrar. Altın halka 2,4 saniyede 35 metreye ulaşır ve galeri duvarına kadar ilerler. Yerde yakalanırsanız 55 can kaybedip 3 metreye kadar geri itilirsiniz. Space ile zıplayın, Z ile kaçının veya E ile atılın. İzometrik kamerada dalga geçince Space yeniden otomatik hedefli ok atar.
- Tarcıt max karakterHpx10xkarakter sayısı canla savaşır. İlk dalganın ardından en yakın oyuncunun peşine düşer. Kutsal Hücum sırasında şeritten ve bitiş çemberinden çıkın. Rünlü Savuruş dalgasını yana kaçarak veya zamanında atılarak aşın. Gök Kılıçları için ilk çarpmadan önce 1,9 saniyeniz var. Dokuz işaretli çemberden uzaklaşın. İsabet 0,45 saniye sersemletir. Tarcıt yakındayken aralarda kılıcını da kullanır. Herkes arenadan çıktığında karşılaşma sıfırlanır.
- FPS sınırı ve V-Sync ayarları F10 menüsündedir. Adrese `?perf=1` eklenince tarayıcı konsolunda `window.saimPerf` görüntülenebilir.

## Teknik notlar

0.1.120 istemci modülleri, Wolfmark LOD modeli ve malzemeleri yerel kopyadır. Ada geometrisi, ışık ve mozaik `src/valley/island*.js`, ortak rota ve çarpışma `src/valley/path.js`, oturumlar ve savaş `server/demo.mjs` içindedir. Dünya birimi metredir. Su 0, iskele 1,5, kaya kemeri geçişi 8, orta sahanlık 22, kapı 32, zemin 35 ve gotik tahtın kule tepesi yaklaşık 54,5 metredir. Dış çap 120 m’dir. Yürüyüş sınırını galerinin 48 duvar bölümü belirler.


