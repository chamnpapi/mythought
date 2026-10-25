CREATE SCHEMA IF NOT EXISTS private;
CREATE TABLE IF NOT EXISTS private.owner (singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), id uuid NOT NULL UNIQUE);
CREATE OR REPLACE FUNCTION public.is_owner() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$ SELECT EXISTS(SELECT 1 FROM private.owner WHERE id = auth.uid()) $$;
REVOKE ALL ON SCHEMA private FROM PUBLIC;
CREATE TABLE IF NOT EXISTS private.sessions (token_hash text PRIMARY KEY, owner_id uuid NOT NULL, expires_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS private.login_attempts (key text PRIMARY KEY, attempts int NOT NULL DEFAULT 0, reset_at timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS public.profiles (id uuid PRIMARY KEY, username text UNIQUE NOT NULL DEFAULT 'me', display_name text NOT NULL DEFAULT 'My space', bio text NOT NULL DEFAULT '', theme_preference text NOT NULL DEFAULT 'light' CHECK(theme_preference IN ('light','dark')), avatar_media_id uuid, cover_media_id uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.posts (
 id uuid PRIMARY KEY, owner_id uuid NOT NULL, parent_post_id uuid REFERENCES public.posts(id), root_post_id uuid NOT NULL REFERENCES public.posts(id) DEFERRABLE INITIALLY DEFERRED,
 status text NOT NULL CHECK(status IN ('draft','published','deleted')), show_in_feed boolean NOT NULL DEFAULT true,
 content_json jsonb NOT NULL, search_text text NOT NULL DEFAULT '', revision int NOT NULL DEFAULT 1 CHECK(revision>0),
 published_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), deleted_at timestamptz,
 CHECK(parent_post_id IS NULL OR parent_post_id<>id), CHECK(status<>'published' OR published_at IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS posts_feed ON public.posts(owner_id,status,published_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS posts_tree ON public.posts(owner_id,root_post_id,parent_post_id);
CREATE INDEX IF NOT EXISTS posts_search ON public.posts USING gin(to_tsvector('simple',search_text));
CREATE TABLE IF NOT EXISTS public.media_assets (id uuid PRIMARY KEY,owner_id uuid NOT NULL,storage_path text NOT NULL UNIQUE,thumbnail_path text, mime_type text NOT NULL,bytes bigint NOT NULL CHECK(bytes>0),width int NOT NULL,height int NOT NULL,duration_ms int,upload_state text NOT NULL DEFAULT 'ready' CHECK(upload_state IN ('pending','uploading','ready','error')),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS public.post_media (post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE, media_id uuid REFERENCES public.media_assets(id),sort_order int NOT NULL,PRIMARY KEY(post_id,media_id),UNIQUE(post_id,sort_order));
CREATE TABLE IF NOT EXISTS public.replies (id uuid PRIMARY KEY,owner_id uuid NOT NULL,post_id uuid NOT NULL REFERENCES public.posts(id),body text NOT NULL CHECK(length(body) BETWEEN 1 AND 100000),created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now(),deleted_at timestamptz);
CREATE TABLE IF NOT EXISTS public.likes (owner_id uuid NOT NULL,post_id uuid REFERENCES public.posts(id),created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(owner_id,post_id));
CREATE TABLE IF NOT EXISTS public.bookmarks (id uuid PRIMARY KEY,owner_id uuid NOT NULL,post_id uuid REFERENCES public.posts(id),created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,post_id));
CREATE INDEX IF NOT EXISTS bookmarks_date ON public.bookmarks(owner_id,created_at DESC);
CREATE TABLE IF NOT EXISTS public.bookmark_tags (id uuid PRIMARY KEY,owner_id uuid NOT NULL,slug text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,slug),CHECK(slug=lower(trim(slug)) AND left(slug,1)<>'#' AND length(slug) BETWEEN 1 AND 40));
CREATE TABLE IF NOT EXISTS public.bookmark_tag_links (bookmark_id uuid REFERENCES public.bookmarks(id) ON DELETE CASCADE,tag_id uuid REFERENCES public.bookmark_tags(id) ON DELETE CASCADE,PRIMARY KEY(bookmark_id,tag_id));
CREATE TABLE IF NOT EXISTS public.post_links (source_post_id uuid REFERENCES public.posts(id) ON DELETE CASCADE,target_post_id uuid REFERENCES public.posts(id),link_type text NOT NULL DEFAULT 'reference' CHECK(link_type='reference'),PRIMARY KEY(source_post_id,target_post_id));
CREATE OR REPLACE FUNCTION public.enforce_parent() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE p public.posts;
BEGIN
 IF TG_OP='UPDATE' AND (NEW.parent_post_id IS DISTINCT FROM OLD.parent_post_id OR NEW.root_post_id<>OLD.root_post_id OR NEW.owner_id<>OLD.owner_id) THEN RAISE EXCEPTION 'Reparenting is disabled'; END IF;
 IF NEW.parent_post_id IS NULL THEN IF NEW.root_post_id<>NEW.id THEN RAISE EXCEPTION 'Invalid root'; END IF;
 ELSE SELECT * INTO p FROM public.posts WHERE id=NEW.parent_post_id; IF p.id IS NULL OR p.owner_id<>NEW.owner_id OR p.status='draft' OR p.root_post_id<>NEW.root_post_id THEN RAISE EXCEPTION 'Invalid parent'; END IF; END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS post_parent ON public.posts;
CREATE TRIGGER post_parent BEFORE INSERT OR UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.enforce_parent();
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['posts','media_assets','replies','likes','bookmarks','bookmark_tags'] LOOP
 EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('DROP POLICY IF EXISTS owner_only ON public.%I',t);
 EXECUTE format('CREATE POLICY owner_only ON public.%I FOR ALL TO authenticated USING (public.is_owner() AND owner_id=auth.uid()) WITH CHECK (public.is_owner() AND owner_id=auth.uid())',t);
 END LOOP;
END $$;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_only ON public.profiles FOR ALL TO authenticated USING(public.is_owner() AND id=auth.uid()) WITH CHECK(public.is_owner() AND id=auth.uid());
ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_only ON public.post_media FOR ALL TO authenticated USING(public.is_owner() AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.media_assets m WHERE m.id=media_id AND m.owner_id=auth.uid())) WITH CHECK(public.is_owner() AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.media_assets m WHERE m.id=media_id AND m.owner_id=auth.uid()));
ALTER TABLE public.bookmark_tag_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_only ON public.bookmark_tag_links FOR ALL TO authenticated USING(public.is_owner() AND EXISTS(SELECT 1 FROM public.bookmarks b WHERE b.id=bookmark_id AND b.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.bookmark_tags t WHERE t.id=tag_id AND t.owner_id=auth.uid())) WITH CHECK(public.is_owner() AND EXISTS(SELECT 1 FROM public.bookmarks b WHERE b.id=bookmark_id AND b.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.bookmark_tags t WHERE t.id=tag_id AND t.owner_id=auth.uid()));
ALTER TABLE public.post_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY owner_only ON public.post_links FOR ALL TO authenticated USING(public.is_owner() AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=source_post_id AND p.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=target_post_id AND p.owner_id=auth.uid())) WITH CHECK(public.is_owner() AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=source_post_id AND p.owner_id=auth.uid()) AND EXISTS(SELECT 1 FROM public.posts p WHERE p.id=target_post_id AND p.owner_id=auth.uid()));
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.profiles,public.posts,public.media_assets,public.post_media,public.replies,public.likes,public.bookmarks,public.bookmark_tags,public.bookmark_tag_links,public.post_links TO authenticated;
