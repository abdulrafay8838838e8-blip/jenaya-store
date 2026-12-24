-- media: public pictures, written only by administrators.
-- payment-proofs: private. A customer can add a file only inside the folder named after their own
-- order's secret token; only administrators can open the files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "admins add media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select private.is_admin()));
create policy "admins change media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select private.is_admin())) with check (bucket_id = 'media' and (select private.is_admin()));
create policy "admins remove media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
create policy "admins read files" on storage.objects for select to authenticated
  using (bucket_id in ('media', 'payment-proofs') and (select private.is_admin()));
create policy "customers add proof for own order" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs' and private.can_upload_proof(name));
