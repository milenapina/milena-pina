# E-mails do login (Supabase Auth) com o nome Milena Pina

Como usar: em Supabase > Authentication > Emails (aba Templates), escolha cada modelo, cole o Assunto e o Corpo abaixo e clique em Salvar. Antes disso, configure o SMTP (aba SMTP Settings) com os valores da seção 1.

## 1. SMTP (Supabase > Authentication > Emails > SMTP Settings)

Ligue "Enable custom SMTP" e preencha:

| Campo | Valor |
|---|---|
| Sender email | `contato@milenapina.com.br` |
| Sender name | `Milena Pina` |
| Host | `smtp.resend.com` |
| Port number | `465` |
| Username | `resend` |
| Password | a chave de API do Resend (você cola, não mande para ninguém) |

Depois de salvar, o limite padrão fica em 30 e-mails por hora. Pode subir em Authentication > Rate Limits se precisar.

Para os e-mails da loja (compra aprovada, arte enviada, lançamentos) usarem o mesmo nome, crie também nos secrets das funções:

- `RESEND_API_KEY` = a mesma chave do Resend
- `EMAIL_FROM` = `Milena Pina <contato@milenapina.com.br>`

## 2. Confirm signup

**Assunto:** Confirme seu cadastro

**Corpo (Source):**

```html
<div style="margin:0;padding:32px 16px;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
  <div style="max-width:520px;margin:0 auto;background:#3a1a20;border-radius:10px;padding:32px">
    <img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">
    <h1 style="margin:0 0 18px;font-size:22px;color:#f1e8dc">Confirme seu cadastro</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 22px">Falta só um passo para ativar sua conta no site da Milena Pina. Clique no botão abaixo para confirmar seu e-mail.</p>
    <p style="margin:0 0 22px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Confirmar e-mail</a></p>
    <p style="font-size:13px;line-height:1.5;color:#cdbfae;margin:0">Se você não criou esta conta, ignore este e-mail.</p>
  </div>
</div>
```

## 3. Reset Password

**Assunto:** Redefinir senha

**Corpo (Source):**

```html
<div style="margin:0;padding:32px 16px;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
  <div style="max-width:520px;margin:0 auto;background:#3a1a20;border-radius:10px;padding:32px">
    <img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">
    <h1 style="margin:0 0 18px;font-size:22px;color:#f1e8dc">Redefinir senha</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 22px">Recebemos um pedido para criar uma nova senha para sua conta. Clique no botão abaixo para escolher a nova senha.</p>
    <p style="margin:0 0 22px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Criar nova senha</a></p>
    <p style="font-size:13px;line-height:1.5;color:#cdbfae;margin:0">Se você não pediu isso, ignore este e-mail. Sua senha atual continua valendo.</p>
  </div>
</div>
```

## 4. Magic Link

**Assunto:** Entrar na sua conta

**Corpo (Source):**

```html
<div style="margin:0;padding:32px 16px;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
  <div style="max-width:520px;margin:0 auto;background:#3a1a20;border-radius:10px;padding:32px">
    <img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">
    <h1 style="margin:0 0 18px;font-size:22px;color:#f1e8dc">Entrar na sua conta</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 22px">Use o botão abaixo para entrar na sua conta. O link vale por pouco tempo e só pode ser usado uma vez.</p>
    <p style="margin:0 0 22px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Entrar</a></p>
    <p style="font-size:13px;line-height:1.5;color:#cdbfae;margin:0">Se você não pediu este link, ignore este e-mail.</p>
  </div>
</div>
```

## 5. Change Email Address

**Assunto:** Confirme seu novo e-mail

**Corpo (Source):**

```html
<div style="margin:0;padding:32px 16px;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
  <div style="max-width:520px;margin:0 auto;background:#3a1a20;border-radius:10px;padding:32px">
    <img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">
    <h1 style="margin:0 0 18px;font-size:22px;color:#f1e8dc">Confirme seu novo e-mail</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 22px">Recebemos um pedido para trocar o e-mail da sua conta. Clique no botão abaixo para confirmar o novo endereço.</p>
    <p style="margin:0 0 22px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Confirmar novo e-mail</a></p>
    <p style="font-size:13px;line-height:1.5;color:#cdbfae;margin:0">Se você não pediu essa troca, ignore este e-mail e fale com a gente pelo WhatsApp (19) 97813-1829.</p>
  </div>
</div>
```

## 6. Invite user

**Assunto:** Convite para o site da Milena Pina

**Corpo (Source):**

```html
<div style="margin:0;padding:32px 16px;background:#2a1217;font-family:Arial,Helvetica,sans-serif;color:#f1e8dc">
  <div style="max-width:520px;margin:0 auto;background:#3a1a20;border-radius:10px;padding:32px">
    <img src="https://milenapina.com.br/logo/pina-email.png" width="120" height="67" alt="Pina" style="display:block;border:0;margin:0 0 20px;width:120px;height:67px;font-size:28px;font-weight:bold;color:#f1e8dc">
    <h1 style="margin:0 0 18px;font-size:22px;color:#f1e8dc">Convite para o site da Milena Pina</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 22px">Você recebeu um convite para criar sua conta no site da Milena Pina. Clique no botão abaixo para aceitar.</p>
    <p style="margin:0 0 22px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ee8a74;color:#2a1217;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">Aceitar convite</a></p>
    <p style="font-size:13px;line-height:1.5;color:#cdbfae;margin:0">Se não esperava este convite, ignore este e-mail.</p>
  </div>
</div>
```
