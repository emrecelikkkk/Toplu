-- Toplu Hidrometri: mevcut iki Supabase hatasını güvenli ve tekrar çalıştırılabilir şekilde düzeltir.
-- Supabase Dashboard > SQL Editor > New query bölümünde tamamını çalıştırın.

-- 1) İstasyonlar tablosu RLS politikaları: önce varsa aynı isimlileri kaldır.
alter table public.istasyonlar enable row level security;
drop policy if exists "giris_okuma" on public.istasyonlar;
drop policy if exists "giris_ekleme" on public.istasyonlar;
drop policy if exists "giris_guncelleme" on public.istasyonlar;
drop policy if exists "giris_silme" on public.istasyonlar;
create policy "giris_okuma" on public.istasyonlar for select to authenticated using (true);
create policy "giris_ekleme" on public.istasyonlar for insert to authenticated with check (true);
create policy "giris_guncelleme" on public.istasyonlar for update to authenticated using (true) with check (true);
create policy "giris_silme" on public.istasyonlar for delete to authenticated using (true);

-- 2) Ölçüm fotoğrafları tablosu ve eksik sütunlar.
create table if not exists public.olcum_fotolari (
  id uuid primary key,
  kod text not null,
  dosya text,
  olcum_tarihi date,
  not_metni text,
  yukleyen text not null,
  yuklenme timestamptz not null default now()
);
alter table public.olcum_fotolari add column if not exists tur text;
alter table public.olcum_fotolari add column if not exists olcum_id text;
alter table public.olcum_fotolari add column if not exists olcum_tarihi date;
alter table public.olcum_fotolari add column if not exists not_metni text;
alter table public.olcum_fotolari add column if not exists dosya text;
alter table public.olcum_fotolari add column if not exists yukleyen text;
alter table public.olcum_fotolari add column if not exists yuklenme timestamptz not null default now();
alter table public.olcum_fotolari enable row level security;

drop policy if exists "olcum_okuma" on public.olcum_fotolari;
drop policy if exists "olcum_ekleme" on public.olcum_fotolari;
create policy "olcum_okuma" on public.olcum_fotolari for select to authenticated using (true);
create policy "olcum_ekleme" on public.olcum_fotolari for insert to authenticated
  with check (yukleyen = auth.jwt() ->> 'email');

-- 3) Storage bucket ve politikaları. Bucket zaten varsa değiştirilmez.
insert into storage.buckets (id, name, public)
values ('istasyon-foto', 'istasyon-foto', false)
on conflict (id) do nothing;

drop policy if exists "foto_okuma" on storage.objects;
drop policy if exists "foto_ekleme" on storage.objects;
drop policy if exists "foto_guncelleme" on storage.objects;
drop policy if exists "foto_silme" on storage.objects;
create policy "foto_okuma" on storage.objects for select to authenticated
  using (bucket_id = 'istasyon-foto');
create policy "foto_ekleme" on storage.objects for insert to authenticated
  with check (bucket_id = 'istasyon-foto');
create policy "foto_guncelleme" on storage.objects for update to authenticated
  using (bucket_id = 'istasyon-foto') with check (bucket_id = 'istasyon-foto');
create policy "foto_silme" on storage.objects for delete to authenticated
  using (bucket_id = 'istasyon-foto');

-- PostgREST şema önbelleğini yenile; olcum_id sütunu hemen tanınsın.
notify pgrst, 'reload schema';
