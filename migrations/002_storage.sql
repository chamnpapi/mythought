-- Supabase only. Bucket must remain private. Browser uploads intentionally have no policy:
-- all uploads pass the authenticated server's byte, duration, MIME and quota checks.
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES('thought-media','thought-media',false,104857600,ARRAY['image/jpeg','image/png','image/webp','video/mp4'])
ON CONFLICT(id) DO UPDATE SET public=false;
CREATE POLICY thought_owner_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='thought-media' AND public.is_owner() AND (storage.foldername(name))[1]=auth.uid()::text);
