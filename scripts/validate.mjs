// Runs every automated quality check, keeps going after a failure, and reports them together.
import { spawnSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'

const checks = [
  ['Types', 'npm run typecheck'],
  ['Lint', 'npm run lint'],
  ['Unit, component and database rules, with coverage floor', 'npm test -- --coverage'],
  ['End-to-end, accessibility, page errors and security policy (builds first)', 'npm run test:e2e'],
  ['Dependencies (high severity and above)', 'npm audit --audit-level=high'],
]

// Checks always run against the build with no server, whatever the shell or .env files hold.
const env = { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' }

const results = checks.map(([name, command]) => {
  console.log(`\n=== ${name}: ${command}`)
  const started = Date.now()
  const passed = spawnSync(command, { shell: true, stdio: 'inherit', env }).status === 0
  return { name, passed, seconds: Math.round((Date.now() - started) / 1000) }
})

const passed = results.every((result) => result.passed)
const table = [
  '| Check | Result | Time |',
  '| --- | --- | --- |',
  ...results.map((result) => `| ${result.name} | ${result.passed ? 'PASS' : 'FAIL'} | ${result.seconds}s |`),
].join('\n')
const report = `## Validation: ${passed ? 'PASS' : 'FAIL'}\n\n${table}\n`

console.log(`\n${report}`)
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report)
process.exit(passed ? 0 : 1)
