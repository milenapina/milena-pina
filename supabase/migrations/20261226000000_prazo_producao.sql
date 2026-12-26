-- O prazo de entrega agora vem da transportadora (por CEP); o texto fixo fala só da produção.
update public.settings
  set value = 'Produção em até 7 dias úteis após a confirmação do pagamento.'
  where key = 'prazo_producao'
    and value = 'Produção em até 7 dias úteis após a confirmação do pagamento e entrega em até 15 dias após o envio.';
