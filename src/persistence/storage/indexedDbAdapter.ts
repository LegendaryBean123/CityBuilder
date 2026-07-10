// IndexedDB storage adapter (P3): the web persistence backend. A minimal
// key/value wrapper over one object store — no external dependency. Saves are
// small JSON strings, so a single store keyed by name is all we need.

import type { StorageAdapter } from './adapter'

const DB_NAME = 'idle-city-builder'
const STORE_NAME = 'saves'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function runRequest<T>(
  makeRequest: (store: IDBObjectStore) => IDBRequest<T>,
  mode: IDBTransactionMode,
): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, mode)
        const request = makeRequest(tx.objectStore(STORE_NAME))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
        tx.oncomplete = () => db.close()
      }),
  )
}

/** True when IndexedDB is available (browser). Callers fall back to memory otherwise. */
export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined'
}

export function createIndexedDbAdapter(): StorageAdapter {
  return {
    async read(key) {
      const value = await runRequest<unknown>((store) => store.get(key), 'readonly')
      return typeof value === 'string' ? value : null
    },
    async write(key, value) {
      await runRequest((store) => store.put(value, key), 'readwrite')
    },
    async remove(key) {
      await runRequest((store) => store.delete(key), 'readwrite')
    },
  }
}
