'use strict'
// Optional explicit initialization. The server normally initializes its own schema.
const fs = require('node:fs')
const path = require('node:path')
const { StudyStore } = require('../backend/store.cjs')
const { databasePath } = require('../backend/server.cjs')

process.umask(0o077)
try {
  const file = databasePath(process.env.DATA_DIR)
  fs.mkdirSync(path.dirname(file), {recursive:true, mode:0o700})
  if (['-wal','-shm','-journal'].some(ext => fs.existsSync(file + ext))) {
    throw Error('Database side files exist. Choose a new, empty DATA_DIR.')
  }
  fs.closeSync(fs.openSync(file, 'wx', 0o600))
  const store = new StudyStore(file, new Set())
  store.close()
  console.log('Created an empty GlowSec database in', path.dirname(file))
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Database already exists. Nothing was overwritten.' :
    'Database initialization failed: ' + (error.code || error.message))
  process.exitCode = 1
}
