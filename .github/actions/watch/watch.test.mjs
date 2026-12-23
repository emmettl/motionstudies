import { describe, expect, it } from 'vitest'
import { judge, judgeKeys, parsePresent, render, runsByItself, silentAfter } from './watch.mjs'

const now = new Date('2026-12-23T07:00:00Z')
const DAILY = "on:\n  schedule:\n    - cron: '17 6 * * *'\n"
const PUSH = 'on:\n  push:\n    branches: [main]\n'
const ago = days => new Date(now - days * 86_400_000).toISOString()
const run = (conclusion, days, event = 'schedule') => ({ conclusion, event, created_at: ago(days), html_url: `run-${days}` })
const check = (source, runs, workflow = {}) => judge({ workflow: { path: '.github/workflows/x.yml', state: 'active', created_at: ago(90), ...workflow }, source, runs, now })

describe('silentAfter', () => {
  it('follows the most frequent schedule', () => {
    expect(silentAfter(DAILY)).toBe(3)
    expect(silentAfter("    - cron: '0 6 * * 1'")).toBe(9)
    expect(silentAfter('    - cron: "0 6 1 * *" # monthly')).toBe(35)
    expect(silentAfter("    - cron: '0 6 * * 1'\n    - cron: 17 * * * *")).toBe(3)
    expect(silentAfter(PUSH)).toBeNull()
  })
})

describe('runsByItself', () => {
  it('reads the triggers as written now, not the rest of the file', () => {
    expect(runsByItself(DAILY)).toBe(true)
    expect(runsByItself('on: [push, pull_request]\njobs:\n')).toBe(true)
    expect(runsByItself('name: x\non:\n\n  # after a push\n  workflow_call:\n  pull_request:\njobs:\n  a:\n    if: github.event_name == \'push\'\n')).toBe(false)
  })
})

describe('judge', () => {
  it('flags a schedule after three failures, ignoring cancelled and skipped runs', () => {
    expect(check(DAILY, [run('failure', 0), run('cancelled', 1), run('timed_out', 1), run('skipped', 2)])).toBeNull()
    expect(check(DAILY, [run('failure', 0), run('cancelled', 1), run('timed_out', 1), run('failure', 2), run('success', 3)])).toMatchObject({ key: 'x.yml:red', url: 'run-0', text: 'failed 3 times in a row' })
  })
  it('flags any other automatic job on its newest failure, until a green run', () => {
    expect(check(PUSH, [run('skipped', 0, 'workflow_run'), run('failure', 40, 'workflow_run')])?.key).toBe('x.yml:red')
    expect(check(PUSH, [run('success', 0, 'workflow_dispatch'), run('failure', 1, 'push')])).toBeNull()
  })
  it('leaves pull requests and manual-only jobs alone', () => {
    expect(check(PUSH, [run('failure', 0, 'pull_request')])).toBeNull()
    expect(check('on:\n  workflow_dispatch:\n', [run('failure', 0, 'workflow_dispatch'), run('failure', 90, 'push')])).toBeNull()
  })
  it('flags a schedule that starts nothing, even when pushes still run', () => {
    expect(check(DAILY, [run('success', 0, 'push'), run('success', 4)])?.key).toBe('x.yml:silent')
    expect(check(DAILY, [])?.key).toBe('x.yml:silent')
    expect(check(DAILY, [], { created_at: ago(1) })).toBeNull()
  })
  it('flags a schedule GitHub switched off, not one a person did', () => {
    expect(check(DAILY, [], { state: 'disabled_inactivity' })?.key).toBe('x.yml:stopped')
    expect(check(DAILY, [], { state: 'disabled_manually' })).toBeNull()
  })
})

describe('keys', () => {
  it('reports missing, refused and expiring keys', () => {
    const kinds = (present, token) => judgeKeys(parsePresent(present), token, now).map(finding => finding.key)
    expect(kinds('CLOUDFLARE_API_TOKEN=false\nOTHER_KEY=true', null)).toEqual(['CLOUDFLARE_API_TOKEN:missing'])
    const present = 'CLOUDFLARE_API_TOKEN=true'
    expect(kinds(present, { status: 'active', expiresOn: null })).toEqual([])
    expect(kinds(present, { status: 'active', expiresOn: ago(-60) })).toEqual([])
    expect(kinds(present, { status: 'active', expiresOn: ago(-10) })).toEqual(['CLOUDFLARE_API_TOKEN:expiring'])
    expect(kinds(present, { status: 'expired' })).toEqual(['CLOUDFLARE_API_TOKEN:invalid'])
  })
  it('never repeats a malformed line, which could hold a value', () => {
    expect(() => parsePresent('KEY=hunter2')).toThrow(/^(?!.*hunter2)/)
  })
})

describe('render', () => {
  it('comments only on what is new', () => {
    const jobs = [{ key: 'a.yml:red', file: 'a.yml', url: 'u', text: 'failed 3 times in a row', lastGreen: ago(5) }]
    const first = render({ jobs, keys: [], now })
    expect(first.title).toBe('Needs a fix: 1 job')
    expect(first.body).toContain('Last green 2026-12-18.')
    expect(first.comment).toContain('`a.yml`')
    expect(render({ jobs, keys: [], previousBody: first.body, now }).comment).toBeNull()
    const keys = [{ key: 'K:missing', name: 'K', text: 'is not set' }]
    expect(render({ jobs, keys, previousBody: first.body, now })).toMatchObject({ title: 'Needs a fix: 1 job and 1 key', comment: 'New: `K` is not set.' })
  })
})
