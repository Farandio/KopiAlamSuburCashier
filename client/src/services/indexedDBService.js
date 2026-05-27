class IndexedDBService {
  constructor() {
    this.dbName = 'KopiAlamSuburPOS';
    this.dbVersion = 1;
    this.db = null;
  }

  init() {
    return new Promise((resolve, reject) => {
      if (this.db) {
        return resolve(this.db);
      }

      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = (event) => {
        console.error('IndexedDB open error:', event);
        reject(event);
      };

      request.onsuccess = (event) => {
        this.db = event.target.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains('offline_transactions')) {
          db.createObjectStore('offline_transactions', { keyPath: 'temp_id' });
        }
      };
    });
  }

  async saveTransaction(transactionData) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['offline_transactions'], 'readwrite');
      const store = transaction.objectStore('offline_transactions');
      
      const tempId = `offline_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const record = {
        temp_id: tempId,
        data: transactionData,
        created_at: new Date().toISOString()
      };

      const request = store.add(record);

      request.onsuccess = () => {
        resolve(record);
      };

      request.onerror = (event) => {
        reject(event);
      };
    });
  }

  async getAllTransactions() {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['offline_transactions'], 'readonly');
      const store = transaction.objectStore('offline_transactions');
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result || []);
      };

      request.onerror = (event) => {
        reject(event);
      };
    });
  }

  async deleteTransaction(tempId) {
    const db = await this.init();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(['offline_transactions'], 'readwrite');
      const store = transaction.objectStore('offline_transactions');
      const request = store.delete(tempId);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = (event) => {
        reject(event);
      };
    });
  }
}

export default new IndexedDBService();
