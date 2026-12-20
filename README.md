# Hidrometri paneli: kurulum

Sayfalar: `index.html` (İstasyonlar), `havza.html` (Debi ölçümü), `harita.html` (İstasyon haritası ve navigasyon), `limnigraf.html` (Limnigraf defteri).
Yardımcı dosyalar: `store.js` (veri ve giriş), `config.js` (ayarlar), `pwa.js`, `sw.js`, `manifest.webmanifest`, simgeler.

## 1. Supabase (veri ve giriş)

1. supabase.com üzerinde yeni bir proje açın.
2. **SQL Editor** içinde şunu çalıştırın:

```sql
create table if not exists istasyonlar (
  kod text primary key,
  veri jsonb not null default '{}'::jsonb,
  guncellendi timestamptz not null default now()
);
alter table istasyonlar enable row level security;

-- Önce aynı isimli politikaları da kaldır: SQL güvenle tekrar çalıştırılabilir.
drop policy if exists "okuma" on istasyonlar;
drop policy if exists "ekleme" on istasyonlar;
drop policy if exists "guncelleme" on istasyonlar;
drop policy if exists "silme" on istasyonlar;
drop policy if exists "giris_okuma" on istasyonlar;
drop policy if exists "giris_ekleme" on istasyonlar;
drop policy if exists "giris_guncelleme" on istasyonlar;
drop policy if exists "giris_silme" on istasyonlar;

create policy "giris_okuma" on istasyonlar for select to authenticated using (true);
create policy "giris_ekleme" on istasyonlar for insert to authenticated with check (true);
create policy "giris_guncelleme" on istasyonlar for update to authenticated using (true) with check (true);
create policy "giris_silme" on istasyonlar for delete to authenticated using (true);
```

3. **Authentication > Sign In / Providers > Email** bölümünde "Allow new users to sign up" seçeneğini **kapatın**. Böylece kimse kendi kendine hesap açamaz.
4. **Authentication > Users > Add user** ile kullanıcıları siz oluşturun: e-posta ve parola girin, "Auto Confirm User" kutusunu işaretleyin. Her kişi için ayrı hesap açabilirsiniz; ya da tüm ekip için tek bir ortak hesap da olur.
5. **Project Settings > API** bölümünden **Project URL** ve **anon public** anahtarını alın.
6. `config.js` dosyasında `supabaseUrl` ve `supabaseKey` alanlarına bu iki değeri yazın.

## 2. GitHub Pages

1. Yeni bir depo açın ve tüm dosyaları yükleyin (dosyalar tek tek ayrı satır olarak görünmeli).
2. Settings > Pages bölümünde Source: "Deploy from a branch", Branch: `main`, klasör: `/ (root)`.
3. Adres: `https://kullaniciadi.github.io/depo-adi/`

Not: GitHub Pages kodu herkese açık yayınlar, ama veri Supabase'de yalnızca giriş yapanlara açıktır. Anon anahtar kodda görünmesi normal; tek başına veriye erişim sağlamaz.

## 3. Telefona yükleme

Adresi telefonda açın, sonra:

- **Android (Chrome):** üç nokta > "Uygulamayı yükle" veya "Ana ekrana ekle".
- **iPhone (Safari):** Paylaş > "Ana Ekrana Ekle".

**iPhone notu:** Limnigraf USB/seri bağlantısı iPhone'da çalışmaz. Limnigraf için Android Chrome kullanın.

## Notlar

- Limnigraf defterindeki anlık okumalar yalnızca o telefonda kalır.
- Eski sürümde bu tarayıcıda kayıtlı istasyonlar varsa ilk girişte bir kez sunucuya aktarılır.
- Bir kişinin erişimini kapatmak için Authentication > Users bölümünden hesabını silin veya devre dışı bırakın.
- Yeni sürüm yüklediğinizde telefondaki uygulama bir sonraki açılışta güncellenir; hemen görmek için sayfayı yenileyin.

## 4. İstasyon fotoğrafları (bir kez çalıştırın)

Fotoğraflar Supabase Storage içinde, herkese açık olmayan bir klasörde tutulur. SQL Editor'da şunu çalıştırın:

```sql
insert into storage.buckets (id, name, public) values ('istasyon-foto', 'istasyon-foto', false)
on conflict (id) do nothing;

drop policy if exists "foto_okuma" on storage.objects;
drop policy if exists "foto_ekleme" on storage.objects;
drop policy if exists "foto_guncelleme" on storage.objects;
drop policy if exists "foto_silme" on storage.objects;
create policy "foto_okuma" on storage.objects for select to authenticated using (bucket_id = 'istasyon-foto');
create policy "foto_ekleme" on storage.objects for insert to authenticated with check (bucket_id = 'istasyon-foto');
create policy "foto_guncelleme" on storage.objects for update to authenticated using (bucket_id = 'istasyon-foto') with check (bucket_id = 'istasyon-foto');
create policy "foto_silme" on storage.objects for delete to authenticated using (bucket_id = 'istasyon-foto');
```

Fotoğraflar telefonda küçültülerek yüklenir (en çok 1280 px, yaklaşık birkaç yüz KB). Fotoğraflar artık Debi ölçümü sayfasında, her ölçüm kaydı için eklenir (bkz. bölüm 5).

## 5. Ölçüm fotoğrafları ve notları (bir kez çalıştırın)

Her fotoğraf ve not kaydı; ölçüm tarihi, yükleyen kişinin e-postası ve yükleme zamanıyla birlikte saklanır. SQL Editor'da şunu çalıştırın:

```sql
create table if not exists olcum_fotolari (
  id uuid primary key,
  kod text not null,
  dosya text,
  olcum_tarihi date,
  not_metni text,
  yukleyen text not null,
  yuklenme timestamptz not null default now()
);
alter table olcum_fotolari add column if not exists tur text;
alter table olcum_fotolari add column if not exists olcum_id text;
alter table olcum_fotolari enable row level security;
drop policy if exists "olcum_okuma" on olcum_fotolari;
drop policy if exists "olcum_ekleme" on olcum_fotolari;

create policy "olcum_okuma" on olcum_fotolari for select to authenticated using (true);
create policy "olcum_ekleme" on olcum_fotolari for insert to authenticated
  with check (yukleyen = auth.jwt() ->> 'email');
```

Kayıt ekleyen kişi, yalnızca kendi giriş yaptığı e-posta adına kayıt yapabilir. Bölüm 4'teki fotoğraf klasörü SQL'i de bu özellik için gereklidir.

## 6. Ölçüm ekleri ve yol tarifi (bir kez çalıştırın)

Fotoğraflar artık doğrudan ölçüme bağlanır. SQL Editor'da şunu çalıştırın:

```sql
alter table olcum_fotolari add column if not exists tur text;
alter table olcum_fotolari add column if not exists olcum_id text;
```

Aynı SQL'i tekrar çalıştırmanız gerekirse politika çakışmasını önlemek için önce mevcut politikalar kaldırılır. İki hata için ayrıca `SUPABASE_DUZELTME.sql` dosyasını kullanabilirsiniz.

Yol tarifi ve koordinatlar istasyon JSON verisinde tutulur, ek bir SQL gerektirmez. İstasyonlar sayfasında haritaya dokunarak veya mevcut konumdan koordinat kaydedebilirsiniz. Harita sayfası kayıtlı koordinatları gösterir ve Google Maps navigasyon bağlantısı üretir.
