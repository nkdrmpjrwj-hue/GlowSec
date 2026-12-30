'use strict'
const path = require('node:path')
const {spawnSync} = require('node:child_process')
const suites = {
  core: ['api', 'migration', 'read-groups'],
  browser: ['tabs', 'browser', 'workflow', 'practice-all', 'lab-batch2', 'hosted'],
  photo: ['photo', 'multi-photo']
}
const mode = process.argv[2] || 'core'
const tests = mode === 'all' ? Object.values(suites).flat() :
  Object.hasOwn(suites, mode) && suites[mode]
if (!tests) throw Error('Choose core, browser, photo or all.')
for (const name of tests) {
  console.log('\n[' + name + ']')
  const child = spawnSync(process.execPath, [path.join(__dirname, name + '.cjs')], {stdio:'inherit'})
  if (child.error) throw child.error
  if (child.status !== 0) process.exit(child.status || 1)
}
console.log('\nPassed ' + tests.length + ' suites.')
