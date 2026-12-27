-- Chama a função lembrete-pagamento de hora em hora, das 9h às 20h de Brasília.
-- Aplicar só depois de publicar a função.
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('lembrete-pagamento', '0 12-23 * * *', $$
  select net.http_post(url := 'https://pihmvelkbnwlayqdkkwu.supabase.co/functions/v1/lembrete-pagamento',
    headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 60000)
$$);
