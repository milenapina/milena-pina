-- marca quando cada e-mail transacional foi enviado (evita envio duplicado em reentregas do webhook)
alter table public.orders
  add column if not exists email_pago_em timestamptz,
  add column if not exists email_envio_em timestamptz,
  add column if not exists mp_preference_id text;
