import { headers } from 'next/headers';
import { brandFromHost, type Brand } from './brand';

/**
 * Read the brand for the current request from the Host header.
 * Uses `headers()` so Next.js renders the calling route per request.
 */
export function getBrand(): Brand {
  const h = headers();
  return brandFromHost(h.get('x-forwarded-host') ?? h.get('host'));
}
