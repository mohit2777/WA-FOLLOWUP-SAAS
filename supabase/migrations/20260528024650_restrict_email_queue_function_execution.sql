REVOKE ALL ON FUNCTION public.update_email_queue_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.retry_failed_emails() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.retry_failed_emails() TO service_role;
