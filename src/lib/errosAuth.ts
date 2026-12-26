/** Mensagens de login e senha: cada erro do Supabase Auth vira o motivo real, em português. */
export interface ErroAuth { message: string; code?: string; status?: number; name?: string; reasons?: string[] }

const LINK_VENCIDO = 'Este link já foi usado ou venceu.'

function aguarde(msg: string) {
  const s = /after (\d+) seconds?/i.exec(msg)?.[1]
  return s ? `Aguarde ${s} segundos para pedir outro e-mail.` : 'Muitos e-mails pedidos em pouco tempo. Aguarde alguns minutos e tente de novo.'
}

function senhaFraca(e: ErroAuth) {
  const r = e.reasons || []
  if (r.includes('pwned') || /known to be weak|pwned/i.test(e.message)) return 'Esta senha apareceu em vazamentos de outros sites e não é segura. Escolha outra.'
  if (r.includes('length') || /at least \d+ characters/i.test(e.message)) return `A senha precisa ter pelo menos ${/at least (\d+)/i.exec(e.message)?.[1] || 8} caracteres.`
  return 'A senha está simples demais. Misture letras maiúsculas, minúsculas, números e símbolos.'
}

export function traduz(e: ErroAuth): string {
  const msg = e.message || ''
  switch (e.code) {
    case 'invalid_credentials': return 'E-mail ou senha incorretos.'
    case 'email_not_confirmed': return 'Confirme seu e-mail pelo link que enviamos antes de entrar.'
    case 'user_already_exists':
    case 'email_exists': return 'Este e-mail já tem cadastro. Use Entrar ou Esqueci minha senha.'
    case 'same_password': return 'Esta já é a sua senha atual.'
    case 'weak_password': return senhaFraca(e)
    case 'over_email_send_rate_limit': return aguarde(msg)
    case 'over_request_rate_limit': return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
    case 'email_address_invalid': return 'Este e-mail não é válido. Confira se digitou certo.'
    case 'otp_expired': return `${LINK_VENCIDO} Peça um novo.`
    case 'session_not_found':
    case 'session_expired':
    case 'refresh_token_not_found':
    case 'refresh_token_already_used':
    case 'bad_jwt':
    case 'no_authorization':
    case 'user_not_found':
    case 'reauthentication_needed': return 'Seu acesso venceu. Peça um novo link em Recuperar senha.'
    case 'user_banned': return 'Esta conta está bloqueada. Fale conosco no WhatsApp.'
    case 'signup_disabled':
    case 'email_provider_disabled': return 'O cadastro está desativado no momento. Fale conosco no WhatsApp.'
  }
  if (e.name === 'AuthSessionMissingError') return 'Seu acesso venceu. Peça um novo link em Recuperar senha.'
  if (/longer than 72/i.test(msg)) return 'A senha pode ter no máximo 72 caracteres.'
  if (/error sending/i.test(msg)) return 'Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos.'
  if (/cpf/i.test(msg)) return 'CPF inválido ou já cadastrado.'
  if (e.status === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.'
  if (e.name === 'AuthRetryableFetchError' || /failed to fetch|network|load failed/i.test(msg)) return 'Não conseguimos falar com o servidor. Confira sua internet e tente de novo.'
  return 'Não foi possível concluir agora. Tente de novo em alguns minutos.'
}

/** Regras conferidas antes de enviar. O limite de 72 é do Supabase e conta bytes. */
export function validaSenha(senha: string, repetida: string): string {
  if (senha.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (new TextEncoder().encode(senha).length > 72) return 'A senha pode ter no máximo 72 caracteres.'
  if (senha !== repetida) return 'As senhas não conferem.'
  return ''
}

// O link do e-mail volta com o resultado no endereço (#...). Lido uma vez, ao abrir a página,
// porque a navegação dentro do site apaga esse trecho.
const hash = new URLSearchParams(window.location.hash.slice(1))
const busca = new URLSearchParams(window.location.search)
const codigo = hash.get('error_code') || busca.get('error_code')
const comErro = !!codigo || !!hash.get('error_description') || !!busca.get('error_description')

/** Motivo de o link do e-mail (ou o login com Google) não ter funcionado; vazio se não houve erro. */
export const erroDoLink = !comErro ? '' : codigo === 'otp_expired' ? LINK_VENCIDO : 'Não foi possível entrar por este link.'
/** A página foi aberta por um link de recuperação de senha válido. */
export const linkDeRecuperacao = !comErro && hash.get('type') === 'recovery'
