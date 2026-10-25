ALTER TABLE private.owner ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.login_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schema_migrations ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.enforce_related_owner() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.posts p WHERE p.id=NEW.post_id AND p.owner_id=NEW.owner_id AND p.status<>'draft') THEN RAISE EXCEPTION 'Invalid related thought'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER reply_owner BEFORE INSERT OR UPDATE OF owner_id,post_id ON public.replies FOR EACH ROW EXECUTE FUNCTION public.enforce_related_owner();
CREATE TRIGGER like_owner BEFORE INSERT OR UPDATE ON public.likes FOR EACH ROW EXECUTE FUNCTION public.enforce_related_owner();
CREATE TRIGGER bookmark_owner BEFORE INSERT OR UPDATE ON public.bookmarks FOR EACH ROW EXECUTE FUNCTION public.enforce_related_owner();

