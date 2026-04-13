-- Add google_calendar_link column to listings table
ALTER TABLE public.listings 
ADD COLUMN google_calendar_link text;

-- Make calendly_link nullable since now only one is required
ALTER TABLE public.listings 
ALTER COLUMN calendly_link DROP NOT NULL;

-- Add google_calendar_link column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN default_google_calendar_link text;