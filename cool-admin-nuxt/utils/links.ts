import type { Channel } from '~/types'

export function channelHref(channel: Channel): string {
  const raw = String(channel.path || channel.code || '')
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase()
  return raw ? `/${raw}` : '/'
}

export function isActivePath(current: string, href: string): boolean {
  if (href === '/') return current === '/'
  return current === href || current.startsWith(`${href}/`)
}
