# Hidrometri Paneli – Güncel sürüm notları

## Bu pakette yapılanlar

- Limnigraf (`limnigraf.html`) Sürüm 1.5: geçmiş veri çekmede cihazın günlük özet blokları artık kayıt sayılmıyor (her 28 kayıtta bir çıkan bozuk satırlar giderildi). Doğrulamalı çekim (iki kez çekip karşılaştırma), Limnigraf (OEL) ve M-LOG / MCD500 sekmeleri eklendi. M-LOG / MCD500 sekmesi yalnızca okuma komutu gönderir ve ham yanıtı kaydeder; veri tablosu henüz yok. Çekilen geçmiş veri "İstasyona kaydet" ile seçilen istasyonun kaydında (`veri.limnigraf`: aralık, ilk zaman, değer dizisi, günlük özetler, son çekimler) saklanır; yeni çekimler zamanına göre birleşir. Giriş yalnızca bu düğmeye basılınca istenir.
- ADCP: **Ping testi** ekranı. Cihaza yalnızca başlat (`CS`) ve durdur (`===`) gider, ayar gönderilmez; 60 saniyede kendiliğinden durur, cihazın durduğu doğrulanır.
- İstasyon kartına enlem ve boylam alanları eklendi.
- İstasyon konumu, İstasyonlar sayfasındaki etkileşimli haritadan seçilebilir; cihaz konumu izni verilirse mevcut GPS konumu koordinat olarak alınabilir.
- Yeni `harita.html` sayfası eklendi. Kayıtlı istasyonlar listelenir, koordinatlı istasyonlar haritada gösterilir ve Google Maps yol tarifi bağlantısı açılır.
- Debi ölçümü ekranında istasyon geçmişi, yeni ölçüm formundan önce gösterilir. Yeni ölçüm başlatma düğmesi formu açar; geçmişteki bir ölçümün **Aç** düğmesi de ilgili formu görünür yapar.
- Hız-Alan, Manning, Taşkın, Limnigraf ve ADCP araçları mobil alt gezinmeye taşındı. Harita ana gezinmede ayrıca yer alır.
- Dört sayfa küçük telefon, büyük telefon ve tablet ekranlarına uyarlanmıştır.
- PWA önbellek sürümü yükseltildi ve `harita.html` çevrimdışı uygulama kabuğuna eklendi.

## Veri ve algoritma uyumluluğu

- `store.js`, Supabase tablo yapısı ve kimlik doğrulama akışı değiştirilmedi.
- İstasyon koordinatları mevcut `istasyonlar.veri` JSONB alanında `enlem` ve `boylam` özellikleri olarak saklanır; yeni SQL tablosu veya kolon migration'ı gerekmez.
- Hız-Alan, Manning ve taşkın hesaplama fonksiyonlarının formülleri değiştirilmedi.
- Var olan istasyonlar ve ölçüm kayıtları korunur; koordinat alanları boş olan istasyonlar harita listesinde görünür, ancak harita işaretçisi/yol tarifi için koordinat girilmesi gerekir.

## Dağıtım

1. Önce mevcut GitHub deposunun yedeğini alın.
2. ZIP içindeki tüm dosyaları depo kök dizinine yükleyin; mevcut `config.js` dosyasını koruyun.
3. GitHub Pages'in `main` / root dizininden yayınlandığını doğrulayın.
4. Uygulamayı açtıktan sonra bir kez yenileyin. Yeni service worker sürümü eski uygulama önbelleğini yeniler.
5. İstasyonlar sayfasında istasyonları açıp koordinatlarını kaydedin. Harita alt/üst gezinmesinden açılabilir.

## Doğrulama sınırı

Paket içindeki HTML/JavaScript sözdizimi, yinelenen HTML kimlikleri, manifest JSON'u ve PWA kabuk dosyaları statik olarak kontrol edilmiştir. Bu çalışma ortamından GitHub Pages'e yayın veya Supabase sunucusuna gerçek ağ bağlantısı testi yapılamadı; canlı Supabase oturumu ve cihaz izinleri, paketi yükledikten sonra kullanıcı ortamında doğrulanmalıdır.

## Harita servisleri

Etkileşimli harita katmanı Leaflet ve OpenStreetMap döşemelerini çevrimiçi yükler. Harita katmanı erişilemezse koordinatlar elle girilebilir ve kayıtlı istasyonların Google Maps bağlantıları koordinat mevcut olduğu sürece kullanılabilir.


## Acil düzeltme v13
- Debi ölçümü sayfasında hesaplama kartlarını gizleyen geçmiş-öncelikli arayüz betiği kaldırıldı.
- Hız-Alan hesaplama ekranı varsayılan olarak görünür bırakıldı.
- Service worker önbellek sürümü v13 yapıldı; eski gizlenmiş sayfa önbelleğinin yenilenmesi sağlandı.


## Acil düzeltme v14 – Eski istasyon kayıtlarında eksik dizi alanları
- Debi ölçümü açılırken eski istasyon kayıtlarındaki eksik/geçersiz `ol` ve `adcp` alanları boş diziye dönüştürülür.
- Eski kayıtların bu uyumluluk düzeltmesi yerel depoya ve Supabase'e geri yazılır; mevcut ölçüm verileri korunur.
- Debi grafiği/uyum hesabında ölçüm listesi güvenli biçimde okunur.
- Yeni ölçüm kaydından önce ölçüm ve ADCP dizileri doğrulanır.
- PWA önbellek sürümü `hidrometri-v14` olarak yükseltildi.
- Doğrulama: HTML içindeki JavaScript blokları ve bağımsız JS dosyaları Node.js sözdizimi kontrolünden geçti; yinelenen HTML ID bulunmadı; eski kayıt veri yapısı için uyumluluk testi başarılı.
- Canlı Supabase ağı ve gerçek fotoğraf yüklemesi bu ortamdan uçtan uca test edilemedi.


## v16 – ADCP ile ölçüm
- Yeni `adcp/` sayfası: bilgisayarda Chrome/Edge ile USB Bluetooth adaptörünün COM portundan StreamPro ve RiverRay ölçümü; PD0 dosyası açma. Panelin girişini kullanır, sonuç istasyonun ADCP kayıtlarına yazılır.
- `indir/ADCP-Debi.apk`: telefon uygulaması (Android 10+). İstasyondaki "ADCP ile ölç" düğmesi uygulamayı o istasyonla açar.
- `store.js`: kaydederken sunucudaki güncel kayıtla birleştirir; sayfa açıkken başka cihazdan eklenen ölçümler silinmez.
- Uygulamanın imza anahtarı bu depoya konmamalıdır.
- ADCP hesabı gerçek cihaz verisiyle henüz doğrulanmadı; sonuçlar WinRiver II ile karşılaştırılmalıdır.

## v17
- ADCP sayfası Android'de Chrome üzerinden cihaza doğrudan Bluetooth ile bağlanır (Chrome 138 ve üstü). Telefon uygulaması yedek yol olarak kalır.
- Yeni `serbest.html` (Diğer yerler): istasyon olmayan yerlerin ölçümleri. Aynı tabloda `veri.tur = "serbest"` olarak durur, istasyon listelerinde görünmez; yeni SQL gerekmez.

## v18 – Veri güvenliği düzeltmeleri
- Hız-Alan formu artık boş açılır. Örnek veri yalnızca düğmeyle gelir ve kaydedilemez, paylaşılamaz.
- Boş hücre sıfır sayılmaz: eksik mesafe, derinlik, hız, devir veya süre varken debi hesaplanmaz ve kayıt yapılmaz. Hesap formülü değişmedi.
- Eski sürümün örnek sayılarını içeren kayıtlar geçmişte ⚠ ile işaretlenir; kendiliğinden silinmez.
- İnternet yokken oturum süresi dolsa bile site son indirilen listeyle açılır; kayıtlar cihazda bekler, bağlantı gelince gönderilir. Fotoğraflar internet ister.
- Harita konumu İstasyonlar sayfasının yazdığı alandan okur; eski enlem/boylam alanları da desteklenir. Harita bütün menülere eklendi.

## v19 – İnternetsiz ADCP ölçümü
- ADCP sayfası internetsiz açılır, ölçer ve kaydeder; bağlantı gelince sayfa açıkken gönderir.
- Zayıf çekimde sayfa 3 saniye sonra telefondaki kopyadan açılır.
- Ölçüm sürerken sayfa kapanırsa alınan veri durur, "Yarım kalan kayıt" olarak açılabilir.

## v20 – Gerçek cihaz verisiyle doğrulama
- ADCP hesabı, WinRiver II ile alınmış gerçek RiverPro ve RioPro ölçümleriyle (10 geçiş) karşılaştırılıp düzeltildi: üç ışınlı çözüm, ağırlıklı derinlik, taban yakını kesimi, kıyı hızı, kopan taban takibinde ara değer.
- Taban takibi sağlam 8 geçişte toplam debi WinRiver II'den en çok %0,3 farklı. Taban takibi çok kopan 2 geçişte fark büyüktür; uygulama bunları "tekrarlayın" diye işaretler.
- StreamPro ve RiverRay dosyasıyla henüz karşılaştırılmadı.
- "WinRiver II ölçümü aç": .mmt ve PD0 birlikte açılır, iki sonuç yan yana gösterilir.
- Cihaz bağla penceresine "Bağlantı kaydını indir" eklendi: cihazla konuşma metin dosyası olarak alınır.
- StreamPro ve RiverRay, WinRiver II ile aynı başlangıç komutlarıyla ayarlanır.

## v23
- ADCP: su ölçülemeyen örneklerde (sığ kıyı) bekleme süresi artık yol sayılmıyor. Simülasyonda 35 cm ve altı derinlikte ortalama fazla hesap %13-19 iken %2 civarına indi.

## v24 – Saha dayanıklılığı
- Cihaz kapanıp açılırsa ölçüm aynı kayıtta kendiliğinden sürer.
- Cihaz hazırlanırken iptal veya kopma uygulamayı kilitlemez.
