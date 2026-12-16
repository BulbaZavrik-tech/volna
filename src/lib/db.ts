import type { StateStorage } from 'zustand/middleware'

const DB_NAME = 'volna'
const DB_VERSION = 1
const KV_STORE = 'kv'
const BLOB_STORE = 'blobs'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB недоступен'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(KV_STORE)) db.createObjectStore(KV_STORE)
      if (!db.objectStoreNames.contains(BLOB_STORE)) db.createObjectStore(BLOB_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Не удалось открыть локальное хранилище'))
    request.onblocked = () => reject(new Error('Локальное хранилище занято другим окном'))
  })
  return dbPromise
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Ошибка IndexedDB'))
  })
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => Promise<T> | T,
): Promise<T> {
  const db = await openDb()
  const tx = db.transaction(storeName, mode)
  const store = tx.objectStore(storeName)
  const result = await action(store)
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Ошибка транзакции IndexedDB'))
    tx.onabort = () => reject(tx.error ?? new Error('Транзакция IndexedDB отменена'))
  })
  return result
}

export async function idbGet<T>(store: string, key: string): Promise<T | undefined> {
  return withStore<T | undefined>(store, 'readonly', (s) => requestToPromise(s.get(key)))
}

export async function idbPut(store: string, key: string, value: unknown): Promise<void> {
  await withStore(store, 'readwrite', (s) => requestToPromise(s.put(value, key)))
}

export async function idbDelete(store: string, key: string): Promise<void> {
  await withStore(store, 'readwrite', (s) => requestToPromise(s.delete(key)))
}

export async function idbClear(store: string): Promise<void> {
  await withStore(store, 'readwrite', (s) => requestToPromise(s.clear()))
}

/** Хранилище Zustand: IndexedDB с запасным localStorage. */
export const idbStorage: StateStorage = {
  async getItem(name) {
    try {
      const value = await idbGet<string>(KV_STORE, name)
      return value ?? null
    } catch {
      try {
        return localStorage.getItem(name)
      } catch {
        return null
      }
    }
  },
  async setItem(name, value) {
    try {
      await idbPut(KV_STORE, name, value)
    } catch {
      try {
        localStorage.setItem(name, value)
      } catch {
        /* ignore quota errors */
      }
    }
  },
  async removeItem(name) {
    try {
      await idbDelete(KV_STORE, name)
    } catch {
      /* ignore */
    }
    try {
      localStorage.removeItem(name)
    } catch {
      /* ignore */
    }
  },
}

export const localBlobs = {
  get: (id: string) => idbGet<Blob>(BLOB_STORE, id),
  put: (id: string, blob: Blob) => idbPut(BLOB_STORE, id, blob),
  delete: (id: string) => idbDelete(BLOB_STORE, id),
  clear: () => idbClear(BLOB_STORE),
}
