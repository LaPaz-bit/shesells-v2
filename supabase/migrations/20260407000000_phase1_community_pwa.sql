-- =====================================================================
-- Phase 1 community + PWA migration
-- Adds: tags, availability, session feedback, streaks, push notifications,
--       listing_stats view, and supporting RLS + triggers.
-- All new tables are RLS-enabled. Reuses public.handle_updated_at().
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. LISTING TAGS
-- ---------------------------------------------------------------------

CREATE TYPE public.listing_tag AS ENUM (
  'connect',
  'discovery',
  'solution',
  'rpp',
  'objection_handling',
  'other'
);

CREATE TABLE public.listing_tags (
  listing_id UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  tag        public.listing_tag NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (listing_id, tag)
);

CREATE INDEX listing_tags_tag_idx ON public.listing_tags(tag);

ALTER TABLE public.listing_tags ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Listing tags are viewable by everyone"
  ON public.listing_tags FOR SELECT USING (true);

CREATE POLICY "Listing owners can add tags"
  ON public.listing_tags FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND l.user_id = auth.uid()
    )
  );

CREATE POLICY "Listing owners can remove tags"
  ON public.listing_tags FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND l.user_id = auth.uid()
    )
  );

-- ---------------------------------------------------------------------
-- 2. PROFILE AVAILABILITY ("Practicing this week" toggle)
-- ---------------------------------------------------------------------

CREATE TABLE public.profile_availability (
  user_id              UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  practicing_this_week BOOLEAN NOT NULL DEFAULT false,
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profile_availability ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Availability is viewable by everyone"
  ON public.profile_availability FOR SELECT USING (true);

CREATE POLICY "Users manage their own availability"
  ON public.profile_availability FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER set_updated_at_profile_availability
  BEFORE UPDATE ON public.profile_availability
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ---------------------------------------------------------------------
-- 3. SESSION FEEDBACK
-- One rating per booker per listing (unique constraint).
-- ---------------------------------------------------------------------

CREATE TABLE public.session_feedback (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_id      UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  booker_user_id  UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rating          SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  kudos           TEXT[] NOT NULL DEFAULT '{}',
  note            TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT session_feedback_unique_per_booker UNIQUE (listing_id, booker_user_id)
);

CREATE INDEX session_feedback_listing_idx ON public.session_feedback(listing_id);
CREATE INDEX session_feedback_booker_idx  ON public.session_feedback(booker_user_id);

ALTER TABLE public.session_feedback ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Feedback is viewable by everyone"
  ON public.session_feedback FOR SELECT USING (true);

CREATE POLICY "Bookers can submit feedback for others' listings"
  ON public.session_feedback FOR INSERT
  WITH CHECK (
    auth.uid() = booker_user_id
    AND NOT EXISTS (
      SELECT 1 FROM public.listings l
      WHERE l.id = listing_id AND l.user_id = auth.uid()
    )
  );

CREATE POLICY "Bookers can update their own feedback"
  ON public.session_feedback FOR UPDATE
  USING (auth.uid() = booker_user_id);

CREATE POLICY "Bookers can delete their own feedback"
  ON public.session_feedback FOR DELETE
  USING (auth.uid() = booker_user_id);

-- ---------------------------------------------------------------------
-- 4. LISTING STATS VIEW
-- ---------------------------------------------------------------------

CREATE OR REPLACE VIEW public.listing_stats AS
SELECT
  l.id                                      AS listing_id,
  l.user_id                                 AS owner_user_id,
  COALESCE(AVG(sf.rating)::numeric(3,2), 0) AS average_rating,
  COUNT(sf.id)::int                         AS feedback_count
FROM public.listings l
LEFT JOIN public.session_feedback sf ON sf.listing_id = l.id
GROUP BY l.id, l.user_id;

GRANT SELECT ON public.listing_stats TO anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. STREAKS
-- ISO week. Posting a listing OR submitting feedback bumps the streak.
-- Written exclusively by SECURITY DEFINER triggers.
-- ---------------------------------------------------------------------

CREATE TABLE public.streaks (
  user_id          UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_weeks    INT  NOT NULL DEFAULT 0,
  longest_weeks    INT  NOT NULL DEFAULT 0,
  last_active_week DATE,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.streaks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Streaks are viewable by everyone"
  ON public.streaks FOR SELECT USING (true);

CREATE TRIGGER set_updated_at_streaks
  BEFORE UPDATE ON public.streaks
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.bump_user_streak(p_user_id UUID)
RETURNS VOID AS $$
DECLARE
  this_week DATE := date_trunc('week', now())::date;
  prev_week DATE := (date_trunc('week', now()) - INTERVAL '1 week')::date;
  existing  public.streaks%ROWTYPE;
  new_current INT;
BEGIN
  SELECT * INTO existing FROM public.streaks WHERE user_id = p_user_id;

  IF NOT FOUND THEN
    INSERT INTO public.streaks (user_id, current_weeks, longest_weeks, last_active_week)
    VALUES (p_user_id, 1, 1, this_week);
    RETURN;
  END IF;

  IF existing.last_active_week = this_week THEN
    RETURN;
  ELSIF existing.last_active_week = prev_week THEN
    new_current := existing.current_weeks + 1;
  ELSE
    new_current := 1;
  END IF;

  UPDATE public.streaks
    SET current_weeks    = new_current,
        longest_weeks    = GREATEST(existing.longest_weeks, new_current),
        last_active_week = this_week
    WHERE user_id = p_user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.streak_on_listing_insert()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.bump_user_streak(NEW.user_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.streak_on_feedback_insert()
RETURNS TRIGGER AS $$
BEGIN
  PERFORM public.bump_user_streak(NEW.booker_user_id);
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER bump_streak_on_listing
  AFTER INSERT ON public.listings
  FOR EACH ROW EXECUTE FUNCTION public.streak_on_listing_insert();

CREATE TRIGGER bump_streak_on_feedback
  AFTER INSERT ON public.session_feedback
  FOR EACH ROW EXECUTE FUNCTION public.streak_on_feedback_insert();

-- ---------------------------------------------------------------------
-- 6. PUSH SUBSCRIPTIONS
-- ---------------------------------------------------------------------

CREATE TABLE public.push_subscriptions (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint   TEXT NOT NULL UNIQUE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX push_subscriptions_user_idx ON public.push_subscriptions(user_id);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own subscriptions"
  ON public.push_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own subscriptions"
  ON public.push_subscriptions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own subscriptions"
  ON public.push_subscriptions FOR DELETE
  USING (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 7. NOTIFICATION LOG
-- INSERTs come from edge functions (service role), so no INSERT policy.
-- ---------------------------------------------------------------------

CREATE TYPE public.notification_type AS ENUM (
  'new_listing',
  'feedback_prompt'
);

CREATE TABLE public.notification_log (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type       public.notification_type NOT NULL,
  payload    JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at    TIMESTAMPTZ,
  sent_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX notification_log_user_idx ON public.notification_log(user_id, sent_at DESC);

ALTER TABLE public.notification_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own notifications"
  ON public.notification_log FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can mark their own notifications read"
  ON public.notification_log FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
