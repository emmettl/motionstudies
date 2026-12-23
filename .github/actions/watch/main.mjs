// The daily watch (docs/WATCH.md). Node built-ins only, so callers need no checkout or install.
// It fails only when it could not look: a problem it finds goes on the issue.
import { appendFileSync } from 'node:fs'
import { judge, judgeKeys, LABEL, MARKER, parsePresent, render } from './watch.mjs'

const input = name => process.env[`INPUT_${name.toUpperCase()}`]?.trim() ?? ''
const repo = process.env.GITHUB_REPOSITORY
const dryRun = process.env.WATCH_DRY_RUN === 'true'
const now = new Date()

async function request(url, init, attempts = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(20_000) })
      if (attempt === attempts || (response.status < 500 && response.status !== 429)) return response
    } catch (error) {
      if (attempt === attempts) throw error
    }
    await new Promise(resolve => setTimeout(resolve, 2000 * attempt))
  }
}

async function github(path, { method = 'GET', body, accept = 'application/vnd.github+json' } = {}) {
  const response = await request(`https://api.github.com/repos/${repo}${path}`, {
    method,
    headers: { Authorization: `Bearer ${input('github-token')}`, Accept: accept, 'User-Agent': 'motionstudies-watch' },
    body: body && JSON.stringify(body),
  }, method === 'GET' ? 3 : 1)
  if (!response.ok) throw new Error(`GitHub ${method} ${path} answered ${response.status}`)
  if (response.status === 204) return null
  return accept.endsWith('raw+json') ? response.text() : response.json()
}

/** User tokens verify at /user, account-owned ones at /accounts/<id>. Throws when Cloudflare gave no answer. */
async function verifyCloudflare(token) {
  let refusal
  for (const owner of ['user', `accounts/${input('cloudflare-account')}`]) {
    const response = await request(`https://api.cloudflare.com/client/v4/${owner}/tokens/verify`, { headers: { Authorization: `Bearer ${token}` } })
    if (response.status >= 500 || response.status === 429) throw new Error(`Cloudflare answered ${response.status}`)
    const { success, result } = await response.json()
    if (success) return { status: result.status, expiresOn: result.expires_on ?? null }
    refusal = `HTTP ${response.status}`
  }
  return { status: refusal }
}

const { default_branch: branch } = await github('')
const own = process.env.GITHUB_WORKFLOW_REF?.split('@')[0].split('/').slice(2).join('/')
const { workflows } = await github('/actions/workflows?per_page=100')
const jobs = []
for (const workflow of workflows) {
  if (!workflow.path.startsWith('.github/workflows/') || workflow.state === 'deleted') continue
  if (workflow.path === own) {
    // GitHub stops schedules in public repositories after 60 quiet days; enabling the watch again
    // keeps it going. Best effort: GitHub does not document that this restarts the count.
    if (!dryRun) await github(`/actions/workflows/${workflow.id}/enable`, { method: 'PUT' }).catch(error => console.log(`::warning::${error.message}`))
    continue
  }
  const [source, { workflow_runs: runs }] = await Promise.all([
    github(`/contents/${workflow.path}?ref=${branch}`, { accept: 'application/vnd.github.raw+json' }).catch(error => {
      if (error.message.endsWith('answered 404')) return null // only on another branch
      throw error
    }),
    github(`/actions/workflows/${workflow.id}/runs?branch=${branch}&per_page=100`),
  ])
  if (source === null) continue
  const finding = judge({ workflow, source, runs, now })
  if (finding?.key.endsWith(':red')) {
    const { workflow_runs: [green] } = await github(`/actions/workflows/${workflow.id}/runs?branch=${branch}&status=success&per_page=1`)
    finding.lastGreen = green?.created_at ?? null
  }
  if (finding) jobs.push(finding)
}

const token = input('cloudflare-token')
const keys = judgeKeys(parsePresent(input('present')), token ? await verifyCloudflare(token) : null, now)

const open = (await github(`/issues?state=open&labels=${LABEL}&per_page=100`)).find(issue => MARKER.test(issue.body ?? ''))
const runUrl = process.env.GITHUB_RUN_ID && `https://github.com/${repo}/actions/runs/${process.env.GITHUB_RUN_ID}`
const report = render({ jobs, keys, previousBody: open?.body ?? '', now, runUrl })
const summary = report.problems ? `${report.title}\n\n${report.body}` : 'Nothing needs a fix.'
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)

if (!dryRun) {
  if (!report.problems) {
    if (open) {
      await github(`/issues/${open.number}/comments`, { method: 'POST', body: { body: 'Everything is clear again.' } })
      await github(`/issues/${open.number}`, { method: 'PATCH', body: { state: 'closed' } })
    }
  } else if (open) {
    await github(`/issues/${open.number}`, { method: 'PATCH', body: { title: report.title, body: report.body } })
    if (report.comment) await github(`/issues/${open.number}/comments`, { method: 'POST', body: { body: report.comment } })
  } else {
    // GitHub creates the label if it is new, and tells the assignee.
    await github('/issues', { method: 'POST', body: { title: report.title, body: report.body, labels: [LABEL], assignees: [repo.split('/')[0]] } })
  }
}
