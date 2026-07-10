// Storage adapter (§8.7): a thin key/value abstraction over the backend. The
// persistence *logic* (versioning, backups, hydrate) is written once against
// this interface; the medium swaps underneath. Web target uses IndexedDB (P3);
// tests use the in-memory adapter; a Tauri FS adapter can be added at M18
// without touching game code.

export interface StorageAdapter {
  read(key: string): Promise<string | null>
  write(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}
