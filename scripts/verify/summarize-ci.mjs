import fs from 'node:fs'
const file = process.argv[2] ?? 'verify-output.log'
const text = fs.existsSync(file) ? fs.readFileSync(file, 'utf8').replaceAll('\r', '') : ''
const rows = [...text.matchAll(/^(✓|✗) ([^\n]+\.test\.mjs)(?: \(exit (\d+)\))?/gm)].map((m) => ({ pass: m[1] === '✓', name: m[2], exit: m[3] }))
const failed = rows.filter((x) => !x.pass)
const lines = text.split('\n')
const details = []
for (let i = 0; i < lines.length; i++) {
  if (/^(?:FAIL(?:\s|:)|AssertionError|Error:|TypeError:|ReferenceError:|ENOENT:)/.test(lines[i].trim())) {
    details.push(lines.slice(i, Math.min(lines.length, i + 5)).join('\n').trim())
  }
}
const summary = [
  '## Full verify (non-blocking; typecheck is the release blocker)',
  `Result: ${failed.length ? `FAILED (${failed.length} test file(s))` : rows.length ? 'PASSED' : 'NO TEST RESULT FOUND'}`,
  '',
  '### Passed',
  ...(rows.filter((x) => x.pass).map((x) => `- ${x.name}`)),
  '',
  '### Failed',
  ...(failed.length ? failed.map((x) => `- ${x.name}${x.exit ? ` (exit ${x.exit})` : ''}`) : ['- None']),
  '',
  '### Failure details',
  ...(details.length ? details.slice(0, 40).map((d) => `- ${d.replaceAll('\n', ' | ')}`) : ['- No explicit failure detail line was emitted.'])
].join('\n')
console.log(summary)
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
for (const test of failed) {
  const escaped = `${test.name}${test.exit ? ` (exit ${test.exit})` : ''}`.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
  console.log(`::warning title=Full verify failed::${escaped}`)
}
for (const detail of details.slice(0, 20)) {
  const escaped = detail.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A')
  console.log(`::warning title=Verify failure detail::${escaped}`)
}
