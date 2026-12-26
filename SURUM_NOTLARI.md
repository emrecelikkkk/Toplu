# Hidrometri Paneli – Güncel sürüm notları

## Bu pakette yapılanlar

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

## v15 – Kararlılık ve ortak tasarım

Veri güvenliği:
- Bağlantı yokken yapılan kayıtlar artık kaybolmaz; telefonda bekler, bağlantı gelince gönderilir (fotoğraflar dahil).
- İki kişi aynı istasyona ölçüm eklediğinde biri diğerini ezmez; kayıtlar birleştirilir.
- Oturum süresi dolunca sayfa yenilenip form silinmez; oturum arka planda tazelenir, gerekirse aynı ekranda giriş istenir.
- Oturum süresi dolmuş olsa da uygulama çevrimdışı açılır.
- Yarım kalan ölçüm taslak olarak saklanır.

Hesap ve kayıt (formüller değişmedi):
- Muline yöntemi ve a, b katsayıları ölçümle birlikte saklanır. Önceden muline ölçümü "Aç" ile açılınca devir sayısı hız sanılıyordu.
- Devir veya süresi eksik satırlar debiye katılmadığında uyarı verilir.
- Aynı ölçüm ikinci kez kaydedilirken onay istenir.
- Sayfa örnek veriyle değil boş tabloyla açılır; örnek veri düğmesi duruyor.

Arayüz:
- Dört sayfada ortak görünüm, telefonda alt gezinme, üstte eşitleme durumu; koyu tema tüm sayfalarda.
- İstasyon kartlarında "Ölçüm yap", "Yol tarifi" ve "Düzenle" düğmeleri; enlem/boylam alanları ve harita bağlantısı geri geldi.
- Dikey ölçüm tablosu telefon ekranına yana kaydırmadan sığar.
- Boş açılan Manning, Taşkın, Limnigraf ve ADCP sekmeleri düzeltildi (`ekAraclar` ile açılır).
- Limnigraf kablosu çıkınca bağlantı durumu güncellenir.
- Harita kütüphanesi uygulamanın içinde; harita döşemeleri yine internet ister.
- PWA önbellek sürümü `hidrometri-v15`; zayıf bağlantıda 4 saniye sonra telefondaki kopya açılır.
