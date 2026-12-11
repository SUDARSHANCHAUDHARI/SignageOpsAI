// Smoke test for the log analyzer core. Node strips the TS types on import (Node >= 22.18).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseLogs, deriveSeverity } from './logParser.ts'

test('parseLogs flags errors and warnings, skips normal lines', () => {
  const events = parseLogs(
    [
      '2026-10-26T10:00:00 player started',
      '2026-10-26T10:00:05 Refused to frame because X-Frame-Options is DENY',
      '',
      '[10:00:09] request timed out',
    ].join('\n'),
  )

  assert.deepEqual(
    events.map(({ line, level, category, timestamp }) => ({ line, level, category, timestamp })),
    [
      { line: 2, level: 'ERROR', category: 'IFRAME_BLOCKED', timestamp: '2026-10-26T10:00:05' },
      { line: 4, level: 'WARN', category: 'APP_TIMEOUT', timestamp: '[10:00:09]' },
    ],
  )
})

test('deriveSeverity scales with the error count', () => {
  const errors = (n) => Array.from({ length: n }, () => ({ level: 'ERROR' }))
  assert.equal(deriveSeverity([]), 'LOW')
  assert.equal(deriveSeverity(errors(1)), 'MEDIUM')
  assert.equal(deriveSeverity(errors(3)), 'HIGH')
  assert.equal(deriveSeverity(errors(10)), 'CRITICAL')
})
