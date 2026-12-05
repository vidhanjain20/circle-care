import { defaultAccessibility, legacyAccessibilityProfile } from '../../../shared/accessibility'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { seed, type DemoState } from './seed'

export function createStore(path: string) {
  if (path !== ':memory:') mkdirSync(dirname(path), {recursive:true})
  const database = new DatabaseSync(path)
  database.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS demo (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audio (id TEXT PRIMARY KEY, mime TEXT NOT NULL, body BLOB NOT NULL);`)
  const save = database.prepare('UPDATE demo SET data = ? WHERE id = 1')
  database.prepare('INSERT OR IGNORE INTO demo VALUES (1, ?)').run(JSON.stringify(seed()))
  const select = database.prepare('SELECT data FROM demo WHERE id = 1')
  function read() {
    const state = JSON.parse(String(select.get()?.data)) as DemoState
    // Version-one rows have flat preferences and no accessibility profile metadata.
    state.accessibility ??= {
      gerald:legacyAccessibilityProfile('gerald',state.preferences.gerald),
      nikki:legacyAccessibilityProfile('nikki',state.preferences.nikki),
    }
    for (const role of ['gerald','nikki'] as const) {
      state.preferences[role] = {...defaultAccessibility,...state.preferences[role]}
    }
    return state
  }
  return {
    read,
    mutate<T>(change: (state: DemoState, db: DatabaseSync) => T): T {
      database.exec('BEGIN IMMEDIATE')
      try {
        const state = read()
        const result = change(state, database)
        save.run(JSON.stringify(state))
        database.exec('COMMIT')
        return result
      } catch (error) {
        database.exec('ROLLBACK')
        throw error
      }
    },
    audio(id: string) {
      return database.prepare('SELECT mime, body FROM audio WHERE id = ?').get(id) as {mime:string;body:Uint8Array} | undefined
    },
    close: () => database.close(),
  }
}
