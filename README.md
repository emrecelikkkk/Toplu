# Hidrometri paneli: kurulum

Sayfalar: `index.html` (İstasyonlar), `havza.html` (Debi ölçümü), `limnigraf.html` (Limnigraf defteri).
Yardımcı dosyalar: `store.js` (paylaşılan veri), `config.js` (Supabase bilgileri).

## 1. Paylaşımlı veri tabanı (Supabase, ücretsiz)

1. supabase.com üzerinde yeni bir proje açın.
2. SQL Editor'da şunu çalıştırın:

```sql
create table if not exists istasyonlar (
  kod text primary key,
  veri jsonb not null default '{}'::jsonb,
  guncellendi timestamptz not null default now()
);
alter table istasyonlar enable row level security;
create policy "okuma" on istasyonlar for select using (true);
create policy "ekleme" on istasyonlar for insert with check (true);
create policy "guncelleme" on istasyonlar for update using (true) with check (true);
create policy "silme" on istasyonlar for delete using (true);
```

3. Project Settings > API bölümünden **Project URL** ve **anon public** anahtarını alın.
4. `config.js` dosyasını açın, bu iki değeri `supabaseUrl` ve `supabaseKey` alanlarına yazın.

## 2. GitHub Pages

1. GitHub'da yeni bir depo açın (ücretsiz Pages için depo herkese açık olmalı).
2. Bu klasördeki dosyaların hepsini depoya yükleyin.
3. Settings > Pages bölümünde Source: "Deploy from a branch", Branch: `main`, klasör: `/ (root)`.
4. Birkaç dakika sonra adres şöyle olur: `https://kullaniciadi.github.io/depo-adi/`

## Notlar

- Seri port (Limnigraf ve kablolu okuma) yalnızca Chrome veya Edge'de çalışır. Telefonda Android Chrome'u kullanın.
- Debi ölçümü ve istasyon kayıtları paylaşımlı veri tabanına yazılır, herkes görür.
- Limnigraf defterindeki anlık okumalar yalnızca o telefonda kalır, sunucuya gönderilmez.
- Eski sürümde (havza-debi-olcumu-v9) bu tarayıcıda kayıtlı istasyonlar varsa ilk açılışta bir kez sunucuya aktarılır.
- Güvenlik: anon anahtarı sayfa kaynağında herkese açıktır ve bu kurulumda herkes veri ekleyebilir, değiştirebilir veya silebilir. Yalnızca tanıdığınız kişilerle paylaşın. Daha sıkı kontrol için ileride giriş (Supabase Auth) eklenebilir.

## 3. Telefona yükleme

Önce sitenin adresini (https://...github.io/...) telefonda açın, sonra:

- **Android (Chrome):** sağ üstteki üç nokta > "Uygulamayı yükle" veya "Ana ekrana ekle".
- **iPhone (Safari):** Paylaş simgesi > "Ana Ekrana Ekle".

Ana ekranda "Hidrometri" simgesi çıkar. Açtığınızda uygulama gibi tam ekran çalışır. Önceden açılmış sayfalar internet yokken de görünür, ancak veri kaydı için internet gerekir.

**iPhone notu:** Limnigraf USB/seri bağlantısı iPhone'da çalışmaz. Limnigraf okuması için Android Chrome kullanın.

## Yayın sonrası

Yeni bir sürüm yüklediğinizde telefondaki uygulama bir sonraki açılışta güncellenir. Hemen görmek için tarayıcıda sayfayı yenileyin.
