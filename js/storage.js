/* ==========================================================================
   Persistence Layer — IndexedDB (with localStorage fallback) & Image Compressor
   Ready to swap in Firebase Firestore + Cloud Storage once GCP is connected.
   ========================================================================== */

(function () {
  const DB_NAME = 'adiguna_portfolio_db_v2';
  const DB_VERSION = 1;
  const STORE_ITEMS = 'items';
  const LS_KEY = 'adiguna_portfolio_items_v2';

  let dbPromise = null;

  function openDB() {
    if (!('indexedDB' in window)) {
      return Promise.resolve(null);
    }
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_ITEMS)) {
          db.createObjectStore(STORE_ITEMS, { keyPath: 'id' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
    return dbPromise;
  }

  async function readAllRaw() {
    const db = await openDB();
    if (db) {
      return new Promise((resolve) => {
        const tx = db.transaction(STORE_ITEMS, 'readonly');
        const store = tx.objectStore(STORE_ITEMS);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
    }
    try {
      const raw = localStorage.getItem(LS_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  async function writeAllRaw(items) {
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        const store = tx.objectStore(STORE_ITEMS);
        store.clear();
        for (const item of items) {
          store.put(item);
        }
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }
    localStorage.setItem(LS_KEY, JSON.stringify(items));
    return true;
  }

  async function getAllItems() {
    let items = await readAllRaw();
    if (!items || items.length === 0) {
      items = structuredClone(window.PORTFOLIO_SEED_ITEMS || []);
      await writeAllRaw(items);
    }
    return items.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }

  async function saveItem(item) {
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        tx.objectStore(STORE_ITEMS).put(item);
        tx.oncomplete = () => resolve(item);
        tx.onerror = () => reject(tx.error);
      });
    }
    const items = await getAllItems();
    const idx = items.findIndex((i) => i.id === item.id);
    if (idx >= 0) items[idx] = item;
    else items.unshift(item);
    await writeAllRaw(items);
    return item;
  }

  async function deleteItem(id) {
    const db = await openDB();
    if (db) {
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_ITEMS, 'readwrite');
        tx.objectStore(STORE_ITEMS).delete(id);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    }
    const items = (await getAllItems()).filter((i) => i.id !== id);
    await writeAllRaw(items);
    return true;
  }

  async function resetToSeed() {
    const seed = structuredClone(window.PORTFOLIO_SEED_ITEMS || []);
    await writeAllRaw(seed);
    return seed;
  }

  async function replaceAll(items) {
    await writeAllRaw(items);
    return items;
  }

  /**
   * Compress uploaded image client-side (max width 1600px, JPEG 0.82)
   * so multiple high-res photos persist smoothly in IndexedDB.
   */
  function compressImage(file, maxDim = 1600, quality = 0.82) {
    return new Promise((resolve, reject) => {
      if (!file.type.startsWith('image/')) {
        return reject(new Error('File bukan gambar'));
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        };
        img.onerror = () => reject(new Error('Gagal membaca gambar'));
        img.src = reader.result;
      };
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.readAsDataURL(file);
    });
  }

  window.PortfolioStorage = {
    getAllItems,
    saveItem,
    deleteItem,
    resetToSeed,
    replaceAll,
    compressImage
  };
})();
