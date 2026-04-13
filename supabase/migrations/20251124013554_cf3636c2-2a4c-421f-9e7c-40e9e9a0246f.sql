-- Add skool_profile field to profiles table
ALTER TABLE public.profiles
ADD COLUMN skool_profile text;

COMMENT ON COLUMN public.profiles.skool_profile IS 'URL to user Skool profile';