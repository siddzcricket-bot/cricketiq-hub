-- Enable Supabase Cron (pg_cron) in the project before applying this migration.
-- Use the existing database rather than adding scheduled Cloudflare Worker traffic.
create extension if not exists pg_cron;
select cron.schedule('cricketiq-publish-scheduled-articles', '* * * * *', 'select public.publish_scheduled_articles()');
