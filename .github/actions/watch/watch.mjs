// The rules of the daily watch (docs/WATCH.md). Pure: main.mjs fetches, this decides and writes the issue.
// Adapted from Rowdies' red-streak watcher and secrets check.
const DAY = 86_400_000
const FAILED = new Set(['failure', 'timed_out', 'startup_failure'])
const EXPIRY_WARN_DAYS = 21

export const LABEL = 'watch'
export const MARKER = /<!-- motionstudies:watch (\S*) -->/

/** Days without a run after which a schedule counts as silent, or null when the workflow has none. */
export function silentAfter(source) {
  const limits = [...source.matchAll(/^\s*(?:-\s*)?cron:\s*['"]?([^'"#\n]+)/gm)].map(([, cron]) => {
    const [, , dayOfMonth, , dayOfWeek] = cron.trim().split(/\s+/)
    return dayOfMonth !== '*' ? 35 : dayOfWeek !== '*' ? 9 : 3
  })
  return limits.length ? Math.min(...limits) : null
}

/** Whether anything but a person or a pull request starts the workflow as it is written now. */
export function runsByItself(source) {
  const triggers = /^["']?on["']?:.*(?:\n(?:[ \t#-].*)?)*/m.exec(source)?.[0].replace(/#.*/g, '') ?? ''
  return /\b(?:push|schedule|workflow_run)\b/.test(triggers)
}

/**
 * One workflow's finding, or null. `runs` are the default branch's, newest first.
 * A scheduled workflow is red after three failures in a row, any other after its newest failure.
 */
export function judge({ workflow, source, runs, now }) {
  const file = workflow.path.split('/').at(-1)
  const limit = silentAfter(source)
  if (workflow.state === 'disabled_inactivity') {
    return limit === null ? null : { key: `${file}:stopped`, file, text: 'GitHub switched its schedule off because the repository was quiet for 60 days. Enable it on the Actions page.' }
  }
  if (workflow.state !== 'active') return null
  // Whoever starts a manual workflow or opens a pull request sees its result.
  if (!runsByItself(source)) return null
  const own = runs.filter(run => !run.event.startsWith('pull_request'))

  const finished = own.filter(run => run.conclusion === 'success' || FAILED.has(run.conclusion))
  const green = finished.findIndex(run => run.conclusion === 'success')
  const failures = green === -1 ? finished.length : green
  if (failures >= (limit === null ? 1 : 3)) {
    return { key: `${file}:red`, file, url: finished[0].html_url, text: `failed ${failures === 1 ? 'on its newest run' : `${failures} times in a row`}` }
  }
  if (limit !== null) {
    const last = own.find(run => run.event === 'schedule')?.created_at ?? workflow.created_at
    const days = Math.floor((now - Date.parse(last)) / DAY)
    if (days >= limit) return { key: `${file}:silent`, file, text: `its schedule has started nothing for ${days} days` }
  }
  return null
}

/** `NAME=true` lines as [name, present] pairs. */
export function parsePresent(text) {
  return text.split('\n').map(line => line.trim()).filter(Boolean).map(line => {
    const match = /^([A-Z][A-Z0-9_]*)=(true|false)$/.exec(line)
    // Never echo the line: a caller's mistake could have put a value in it.
    if (!match) throw new Error('Each line of `present` must be NAME=true or NAME=false')
    return [match[1], match[2] === 'true']
  })
}

/** `token` is what Cloudflare said about CLOUDFLARE_API_TOKEN: { status, expiresOn }, or null when not asked. */
export function judgeKeys(present, token, now) {
  const found = present.filter(([, set]) => !set).map(([name]) => ({ key: `${name}:missing`, name, text: 'is not set' }))
  const name = 'CLOUDFLARE_API_TOKEN'
  if (!token) return found
  if (token.status !== 'active') found.push({ key: `${name}:invalid`, name, text: `is refused by Cloudflare (${token.status})` })
  else if (token.expiresOn) {
    const days = Math.floor((Date.parse(token.expiresOn) - now) / DAY)
    if (days <= EXPIRY_WARN_DAYS) found.push({ key: `${name}:expiring`, name, text: `expires on ${token.expiresOn.slice(0, 10)}` })
  }
  return found
}

/** Title and body of the issue, and the comment for what is new since `previousBody`. */
export function render({ jobs, keys, previousBody = '', now, runUrl }) {
  const all = [...jobs, ...keys]
  const before = new Set((MARKER.exec(previousBody)?.[1] ?? '').split(',').filter(Boolean))
  const label = finding => `\`${finding.file ?? finding.name}\``
  const jobLine = job => `- ${label(job)} ${job.url ? `[${job.text}](${job.url})` : job.text}${job.lastGreen === undefined ? '' : job.lastGreen ? `. Last green ${job.lastGreen.slice(0, 10)}.` : '. It has never been green.'}`
  const body = [
    ...(jobs.length ? ['**Jobs that need a fix**', '', ...jobs.map(jobLine), ''] : []),
    ...(keys.length ? ['**Keys that need attention**', '', ...keys.map(key => `- ${label(key)} ${key.text}`), ''] : []),
    `This issue closes itself when everything is clear. Checked ${now.toISOString().slice(0, 10)}${runUrl ? ` in [this run](${runUrl})` : ''}. [How the watch works](https://github.com/emmettl/motionstudies/blob/main/docs/WATCH.md).`,
    '',
    `<!-- motionstudies:watch ${all.map(finding => finding.key).join(',')} -->`,
  ].join('\n')
  const added = all.filter(finding => !before.has(finding.key))
  const parts = [jobs.length && `${jobs.length} job${jobs.length === 1 ? '' : 's'}`, keys.length && `${keys.length} key${keys.length === 1 ? '' : 's'}`].filter(Boolean)
  return {
    title: `Needs a fix: ${parts.join(' and ')}`,
    body,
    comment: added.length ? `New: ${added.map(finding => `${label(finding)} ${finding.text}`).join('; ')}.` : null,
    problems: all.length,
  }
}
