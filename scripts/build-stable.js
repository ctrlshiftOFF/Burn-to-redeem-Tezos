const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const rootDir = path.resolve(__dirname, '..')
const nextDir = path.join(rootDir, '.next')
const nextBin = require.resolve('next/dist/bin/next')

function cleanNextArtifacts() {
  fs.rmSync(nextDir, { recursive: true, force: true })
}

function runNextBuild(args = []) {
  const result = spawnSync(process.execPath, [nextBin, 'build', ...args], {
    cwd: rootDir,
    env: process.env,
    encoding: 'utf8',
    stdio: 'pipe',
  })

  if (result.stdout) process.stdout.write(result.stdout)
  if (result.stderr) process.stderr.write(result.stderr)
  if (result.error) {
    console.error(result.error.message)
  }

  return result
}

function isTransientBuildArtifactError(output) {
  return (
    /PageNotFoundError: Cannot find module for page:/.test(output) ||
    /Cannot find module '.*[\\/]\\.next[\\/]server[\\/]app[\\/]/.test(output)
  )
}

function exitCode(result) {
  if (typeof result.status === 'number') return result.status
  return 1
}

function main() {
  cleanNextArtifacts()
  let result = runNextBuild(['--webpack'])
  if (exitCode(result) === 0) process.exit(0)

  const combinedOutput = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  if (!isTransientBuildArtifactError(combinedOutput)) process.exit(exitCode(result))

  console.log('\nTransient Next.js artifact error detected. Retrying clean build with debug output...\n')
  cleanNextArtifacts()
  result = runNextBuild(['--webpack', '--debug'])
  process.exit(exitCode(result))
}

main()
