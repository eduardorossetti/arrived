/**
 * Indica se o telão foi aberto por um endereço que só existe neste computador (localhost, 127.x.x.x, [::1]).
 * Nesse caso o QR (montado com `window.location.origin`) não funciona no celular dos alunos.
 */
export function isLocalOrigin(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '[::1]' || host === '::1' || host === '0.0.0.0') return true
  return /^127(\.\d{1,3}){3}$/.test(host)
}

export const LOCAL_ORIGIN_WARNING =
  'Atenção: o QR aponta para este computador. Abra o telão pelo endereço do túnel (trycloudflare.com).'
