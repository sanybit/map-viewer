/**
 * МОДУЛЬ ХРАНИЛИЩА (IndexedDB)
 * Управление сохранением и загрузкой данных в IndexedDB
 * (Устаревший, заменен DataManagerModule)
 */
window.StorageModule = (function() {
    const DB_NAME = 'GrantaViewerStorage';
    const DB_VERSION = 1;
    let db = null;

    function init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = (event) => {
                const database = event.target.result;
                if (!database.objectStoreNames.contains('data')) {
                    database.createObjectStore('data', { keyPath: 'id' });
                }
            };

            request.onsuccess = (event) => {
                db = event.target.result;
                console.log('IndexedDB открыта успешно');
                resolve();
            };

            request.onerror = (event) => {
                console.error('Ошибка открытия IndexedDB:', event.target.error);
                reject(event.target.error);
            };
        });
    }

    function saveData(id, data) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['data'], 'readwrite');
            const store = transaction.objectStore('data');
            const request = store.put({ id: id, value: data });
            request.onsuccess = () => resolve();
            request.onerror = (event) => reject(event.target.error);
        });
    }

    function loadData(id) {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(['data'], 'readonly');
            const store = transaction.objectStore('data');
            const request = store.get(id);
            request.onsuccess = () => resolve(request.result ? request.result.value : null);
            request.onerror = (event) => reject(event.target.error);
        });
    }

    return {
        init: init,
        saveData: saveData,
        loadData: loadData
    };
})();