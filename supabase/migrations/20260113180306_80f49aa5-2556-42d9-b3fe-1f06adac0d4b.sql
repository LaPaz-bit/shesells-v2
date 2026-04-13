-- Enable pg_cron extension for scheduled jobs
CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;

-- Create function to delete expired listings
CREATE OR REPLACE FUNCTION public.delete_expired_listings()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  DELETE FROM public.listings
  WHERE created_at < NOW() - INTERVAL '30 days';
END;
$$;

-- Schedule the cleanup to run daily at midnight UTC
SELECT cron.schedule(
  'delete-expired-listings',
  '0 0 * * *',
  'SELECT public.delete_expired_listings()'
);