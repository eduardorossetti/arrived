/**
 * Indicates whether the main screen was opened at a host that only exists on this computer (localhost, 127.x.x.x, [::1]).
 * In that case the QR code (built from `window.location.origin`) will not work on students' phones.
 */
export function isLocalOrigin(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, '')
  if (host === 'localhost' || host.endsWith('.localhost')) return true
  if (host === '[::1]' || host === '::1' || host === '0.0.0.0') return true
  return /^127(\.\d{1,3}){3}$/.test(host)
}
