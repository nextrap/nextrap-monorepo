// Generischer, asynchroner Key-Value-Zugriff auf einen IndexedDB Object Store.
// Keine Abhängigkeit von Lit, CodeMirror oder einer konkreten Web Component.
export class TextDB<T> {
  #database?: Promise<IDBDatabase>;

  // Name und Store werden vom Consumer festgelegt; die Verbindung bleibt lazy.
  constructor(
    private readonly databaseName: string,
    private readonly storeName: string,
  ) {}

  // Gleichzeitige Aufrufe teilen die Verbindung; Fehler erlauben einen neuen Versuch.
  #open(): Promise<IDBDatabase> {
    if (!this.#database) {
      const opening = new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(this.databaseName, 1);
        let blocked = false;
        request.onupgradeneeded = () => {
          if (!request.result.objectStoreNames.contains(this.storeName))
            request.result.createObjectStore(this.storeName);
        };
        request.onerror = () => reject(request.error);
        request.onblocked = () => {
          blocked = true;
          reject(new Error(`IndexedDB ${this.databaseName}: opening blocked`));
        };
        request.onsuccess = () => {
          const db = request.result;
          if (blocked) {
            db.close();
            return;
          }
          // Versionswechsel anderer Tabs nicht blockieren; danach erneut öffnen.
          db.onversionchange = () => {
            db.close();
            if (this.#database === opening) this.#database = undefined;
          };
          db.onclose = () => {
            if (this.#database === opening) this.#database = undefined;
          };
          resolve(db);
        };
      });
      this.#database = opening;
      void opening.catch(() => {
        if (this.#database === opening) this.#database = undefined;
      });
    }
    return this.#database;
  }

  // Ein fehlender Key liefert undefined, gespeicherte Werte bleiben strukturiert.
  async get(key: string): Promise<T | undefined> {
    const db = await this.#open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(this.storeName, 'readonly');
      const request = transaction.objectStore(this.storeName).get(key);
      transaction.onabort = () => reject(transaction.error);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result as T | undefined);
    });
  }

  // Erst der erfolgreiche Commit der Transaktion bestätigt die Speicherung.
  async set(key: string, value: T): Promise<void> {
    const db = await this.#open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(this.storeName, 'readwrite');
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore(this.storeName).put(value, key);
    });
  }
}
