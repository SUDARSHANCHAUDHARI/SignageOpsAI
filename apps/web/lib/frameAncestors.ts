// CSP frame-ancestors evaluation (CSP3 §6.4.2 source matching, simplified to origins).

export type FrameAncestorsVerdict = 'none' | 'any' | 'player' | 'restricted'

function defaultPort(protocol: string): string {
  return protocol === 'https:' ? '443' : protocol === 'http:' ? '80' : ''
}

// http sources also match https ancestors (scheme upgrade is allowed by the spec).
function schemeMatches(source: string, protocol: string): boolean {
  return source === protocol || (source === 'http:' && protocol === 'https:')
}

function sourceMatches(source: string, ancestor: URL, page: URL): boolean {
  if (source === '*') return true
  if (source === "'self'") return ancestor.origin === page.origin
  if (/^[a-z][a-z0-9+.-]*:$/.test(source)) return schemeMatches(source, ancestor.protocol)
  const m = source.match(/^(?:([a-z][a-z0-9+.-]*):\/\/)?(\*\.)?([^:/*]+)(?::(\d+|\*))?(?:\/.*)?$/)
  if (!m) return false
  const [, scheme, wildcard, host, port] = m
  if (scheme ? !schemeMatches(`${scheme}:`, ancestor.protocol) : !defaultPort(ancestor.protocol)) return false
  if (wildcard ? !ancestor.hostname.endsWith(`.${host}`) : ancestor.hostname !== host) return false
  if (port === '*') return true
  return (port ?? defaultPort(ancestor.protocol)) === (ancestor.port || defaultPort(ancestor.protocol))
}

// Multiple CSP headers arrive comma-joined; each policy is enforced on its own, so all must allow.
export function evaluateFrameAncestors(csp: string, page: URL, player: URL | null): FrameAncestorsVerdict {
  const sourceLists = csp.split(',').flatMap((policy) => {
    const directive = policy.split(';').map((d) => d.trim().toLowerCase().split(/\s+/))
      .find(([name]) => name === 'frame-ancestors')
    return directive ? [directive.slice(1)] : []
  })
  if (!sourceLists.length) return 'none'
  if (sourceLists.every((sources) => sources.includes('*'))) return 'any'
  if (player && sourceLists.every((sources) => sources.some((s) => sourceMatches(s, player, page)))) return 'player'
  return 'restricted'
}

export function parsePlayerOrigin(value: string | undefined): URL | null {
  try {
    return value ? new URL(new URL(value).origin) : null
  } catch {
    return null
  }
}
