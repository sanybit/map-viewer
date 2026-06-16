/**
 * МОДУЛЬ МЕНЕДЖЕРА ДАННЫХ
 * Управляет картами, библиотеками и состоянием Viewer через IndexedDB
 */
window.DataManagerModule = (function() {
    const DB_NAME = 'MapViewerData';
    const DB_VERSION = 1;
    let db = null;
    let currentMapId = null;

    // ==========================================
    // ИНИЦИАЛИЗАЦИЯ БД (IndexedDB)
    // ==========================================
    function initDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open(DB_NAME, DB_VERSION);
            req.onupgradeneeded = (e) => {
                const database = e.target.result;
                if (!database.objectStoreNames.contains('maps')) database.createObjectStore('maps', { keyPath: 'id' });
                if (!database.objectStoreNames.contains('libraries')) database.createObjectStore('libraries', { keyPath: 'id' });
                if (!database.objectStoreNames.contains('appState')) database.createObjectStore('appState', { keyPath: 'id' });
            };
            req.onsuccess = (e) => { db = e.target.result; resolve(); };
            req.onerror = (e) => reject(e);
        });
    }

    function dbPut(storeName, data) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).put(data);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e);
        });
    }
    
    function dbGet(storeName, id) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).get(id);
            req.onsuccess = () => resolve(req.result);
            req.onerror = (e) => reject(e);
        });
    }
    
    function dbGetAll(storeName) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readonly');
            const req = tx.objectStore(storeName).getAll();
            req.onsuccess = () => resolve(req.result);
            req.onerror = (e) => reject(e);
        });
    }
    
    function dbDelete(storeName, id) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(storeName, 'readwrite');
            tx.objectStore(storeName).delete(id);
            tx.oncomplete = () => resolve();
            tx.onerror = (e) => reject(e);
        });
    }

    // ==========================================
    // ИНТЕРФЕЙС УПРАВЛЕНИЯ (UI)
    // ==========================================
    function injectUI() {
        const style = document.createElement('style');
        style.textContent = `
            .dm-tabs { display: flex; background: var(--light); border-bottom: 1px solid #ddd; }
            .dm-tab { flex: 1; padding: 12px 20px; cursor: pointer; border: none; background: transparent; font-size: 14px; color: var(--dark); font-weight: 600; transition: background 0.2s; border-bottom: 2px solid transparent; }
            .dm-tab:hover { background: #e0e0e0; }
            .dm-tab.active { color: var(--primary); border-bottom-color: var(--primary); background: white; }
            .dm-tab-content { display: none; overflow-y: auto; max-height: 60vh; padding: 15px; }
            .dm-tab-content.active { display: block; }
            .dm-list { list-style: none; padding: 0; margin: 0; }
            .dm-list-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px; border-bottom: 1px solid #eee; transition: background 0.2s; border-radius: 6px; margin-bottom: 5px; }
            .dm-list-item:hover { background: var(--light); }
            .dm-list-info { display: flex; flex-direction: column; gap: 4px; flex-grow: 1; overflow: hidden; cursor: pointer; min-width: 0; }
            .dm-name { font-weight: 600; color: var(--dark); font-size: 14px; white-space: normal; word-break: break-word; line-height: 1.2; }
            .dm-version { font-size: 11px; background: #e0e0e0; padding: 2px 6px; border-radius: 10px; margin-left: 6px; vertical-align: middle; color: #555; white-space: nowrap; }
            .dm-date { font-size: 12px; color: var(--gray); }
            .btn-compact { padding: 8px 12px; display: flex; align-items: center; justify-content: center; font-size: 14px; height: 36px; white-space: nowrap; flex-shrink: 0; }
            .btn-icon { padding: 0; width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; flex-shrink: 0; }
            .btn-danger { background: #e74c3c; color: white; }
            .btn-danger:hover { background: #c0392b; }
            .dm-checkbox { width: 20px; height: 20px; cursor: pointer; accent-color: var(--primary); flex-shrink: 0; margin: 0; }
            .dm-empty { text-align: center; color: var(--gray); padding: 30px; font-style: italic; font-size: 14px; }
            
            @media (max-width: 480px) {
                .dm-tab { padding: 10px; font-size: 13px; }
                .dm-tab-content { padding: 10px 5px; }
                .dm-list-item { padding: 10px 8px; gap: 8px; }
                .dm-name { font-size: 13px; }
                .dm-date { font-size: 11px; }
                .btn-compact { padding: 6px 10px; font-size: 13px; height: 32px; }
                .btn-icon { width: 32px; height: 32px; font-size: 14px; }
                .dm-checkbox { width: 18px; height: 18px; }
            }
        `;
        document.head.appendChild(style);

        const modalHtml = `
            <div id="dataManagerModal" class="modal hidden">
                <div class="modal-content" style="max-width: 600px; width: 90%;">
                    <div class="modal-header">
                        <h3>Менеджер данных</h3>
                        <button class="close-btn" id="dmCloseBtn">&times;</button>
                    </div>
                    <div class="modal-body" style="padding: 0;">
                        <div class="dm-tabs">
                            <button class="dm-tab active" data-target="dm-maps">Карты</button>
                            <button class="dm-tab" data-target="dm-libs">Библиотеки</button>
                        </div>
                        <div id="dm-maps" class="dm-tab-content active">
                            <ul id="dm-maps-list" class="dm-list"></ul>
                        </div>
                        <div id="dm-libs" class="dm-tab-content">
                            <ul id="dm-libs-list" class="dm-list"></ul>
                        </div>
                    </div>
                </div>
            </div>
        `;
        const wrapper = document.createElement('div');
        wrapper.innerHTML = modalHtml;
        document.body.appendChild(wrapper.firstElementChild);

        // Привязка событий вкладок
        document.getElementById('dmCloseBtn').addEventListener('click', () => {
            document.getElementById('dataManagerModal').classList.add('hidden');
        });

        document.querySelectorAll('.dm-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.dm-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.dm-tab-content').forEach(c => c.classList.remove('active'));
                e.target.classList.add('active');
                document.getElementById(e.target.dataset.target).classList.add('active');
            });
        });
    }

    async function renderMaps() {
        const maps = await dbGetAll('maps');
        const list = document.getElementById('dm-maps-list');
        list.innerHTML = '';
        if(maps.length === 0) {
            list.innerHTML = '<li class="dm-empty">Нет загруженных карт</li>';
            return;
        }
        maps.sort((a,b) => b.id - a.id); // Свежие сверху
        
        maps.forEach(map => {
            const li = document.createElement('li');
            li.className = 'dm-list-item';
            
            const btnOpen = document.createElement('button');
            btnOpen.className = 'btn btn-primary btn-compact';
            btnOpen.innerHTML = '📂 Открыть';
            btnOpen.onclick = (e) => { e.stopPropagation(); openMap(map.id); };
            
            const info = document.createElement('div');
            info.className = 'dm-list-info';
            info.onclick = () => openMap(map.id);
            const vStr = map.version ? `<span class="dm-version">${String(map.version).startsWith('v') ? map.version : 'v' + map.version}</span>` : '';
            info.innerHTML = `<span class="dm-name">${map.name}${vStr}</span><span class="dm-date">${map.date}</span>`;
            
            const btnDel = document.createElement('button');
            btnDel.className = 'btn btn-danger btn-icon';
            btnDel.innerHTML = '🗑️';
            btnDel.title = 'Удалить';
            btnDel.onclick = (e) => { e.stopPropagation(); deleteMap(map.id); };
            
            li.appendChild(btnOpen);
            li.appendChild(info);
            li.appendChild(btnDel);
            list.appendChild(li);
        });
    }

    async function renderLibraries() {
        const libs = await dbGetAll('libraries');
        const list = document.getElementById('dm-libs-list');
        list.innerHTML = '';
        if(libs.length === 0) {
            list.innerHTML = '<li class="dm-empty">Нет загруженных библиотек</li>';
            return;
        }
        
        libs.sort((a,b) => b.id - a.id);
        
        libs.forEach(lib => {
            const li = document.createElement('li');
            li.className = 'dm-list-item';
            
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.className = 'dm-checkbox';
            checkbox.checked = lib.active;
            checkbox.title = 'Включить/выключить библиотеку';
            checkbox.onchange = (e) => toggleLibrary(lib.id, e.target.checked);
            
            const info = document.createElement('div');
            info.className = 'dm-list-info';
            info.onclick = (e) => { 
                e.preventDefault(); 
                checkbox.checked = !checkbox.checked;
                toggleLibrary(lib.id, checkbox.checked);
            };
            const vStr = lib.version ? `<span class="dm-version">${String(lib.version).startsWith('v') ? lib.version : 'v' + lib.version}</span>` : '';
            info.innerHTML = `<span class="dm-name">${lib.name}${vStr}</span><span class="dm-date">${lib.date}</span>`;
            
            const btnDel = document.createElement('button');
            btnDel.className = 'btn btn-danger btn-icon';
            btnDel.innerHTML = '🗑️';
            btnDel.title = 'Удалить';
            btnDel.onclick = (e) => { e.stopPropagation(); deleteLibrary(lib.id); };
            
            li.appendChild(checkbox);
            li.appendChild(info);
            li.appendChild(btnDel);
            list.appendChild(li);
        });
    }

    // ==========================================
    // ЛОГИКА (СЛИЯНИЕ И УПРАВЛЕНИЕ)
    // ==========================================
    async function rebuildLibraries() {
        const libs = await dbGetAll('libraries');
        const activeLibs = libs.filter(l => l.active);
        const mergedElements = {};
        
        // Проходим по библиотекам (первая найденная побеждает)
        for (const lib of activeLibs) {
            const elements = Array.isArray(lib.data) ? lib.data : (lib.data.elements || []);
            for (const el of elements) {
                const type = el.type || el.id;
                if (!mergedElements[type]) {
                    mergedElements[type] = el;
                }
            }
        }
        
        const finalLibraryArray = Object.values(mergedElements);
        if (window.ViewerApp && window.ViewerApp.modules && window.ViewerApp.modules.state) {
            window.ViewerApp.modules.state.setLibrary(finalLibraryArray);
        }
    }

    async function openMap(id, skipSave = false) {
        const map = await dbGet('maps', id);
        if (map && window.ViewerApp && window.ViewerApp.modules && window.ViewerApp.modules.state) {
            window.ViewerApp.modules.state.setMap(map.data);
            currentMapId = id;
            if (!skipSave) {
                await dbPut('appState', { id: 'main', currentMapId: currentMapId });
                document.getElementById('dataManagerModal').classList.add('hidden');
            }
        }
    }

    // Запуск фонового сохранения позиции камеры
    function startStateSaver() {
        setInterval(async () => {
            if (!currentMapId) return; // Не сохраняем, если карта не загружена
            const viewState = window.ViewerApp.modules.canvas.getViewState ? window.ViewerApp.modules.canvas.getViewState() : { panX: 0, panY: 0, scale: 1 };
            const stateToSave = {
                id: 'main',
                currentMapId: currentMapId,
                scale: viewState.scale,
                panX: viewState.panX,
                panY: viewState.panY
            };
            await dbPut('appState', stateToSave);
        }, 3000);
    }

    async function init() {
        injectUI();
        await initDB();
        await rebuildLibraries();
        
        // Восстановление последнего состояния
        const appState = await dbGet('appState', 'main');
        if (appState && appState.currentMapId) {
            await openMap(appState.currentMapId, true);
            
            // Пробуем восстановить зум и позицию после рендера (с задержкой)
            setTimeout(() => {
                if (window.ViewerApp && window.ViewerApp.modules && window.ViewerApp.modules.canvas) {
                    const canvasMod = window.ViewerApp.modules.canvas;
                    // Если в холсте есть наша новая функция - применяем сохраненный масштаб и сдвиг
                    if (canvasMod.setViewState && appState.scale !== undefined) {
                        canvasMod.setViewState(appState.panX || 0, appState.panY || 0, appState.scale || 1);
                    }
                }
            }, 500);
        }
        startStateSaver();
    }


    // Вспомогательные функции для удаления/переключения, вызываемые из UI
    async function deleteMap(id) {
        if(confirm('Удалить карту?')) {
            await dbDelete('maps', id);
            if (currentMapId === id) {
                currentMapId = null;
                await dbPut('appState', { id: 'main', currentMapId: null });
            }
            await renderMaps();
        }
    }
    
    async function deleteLibrary(id) {
        if(confirm('Удалить библиотеку?')) {
            await dbDelete('libraries', id);
            await renderLibraries();
            await rebuildLibraries();
        }
    }
    
    async function toggleLibrary(id, active) {
        const lib = await dbGet('libraries', id);
        if (lib) {
            lib.active = active;
            await dbPut('libraries', lib);
            await rebuildLibraries();
        }
    }

    // ==========================================
    // ПУБЛИЧНЫЙ API
    // ==========================================
    return {
        init: init,
        saveMap: async function(fileName, json) {
            const id = Date.now().toString();
            
            // Извлекаем метаданные из файла, если они есть
            const name = json.name || json.mapName || (json.settings && json.settings.mapName) || fileName;
            let dateStr = new Date().toLocaleString();
            if (json.timestamp) dateStr = new Date(json.timestamp).toLocaleString();
            else if (json.date) dateStr = json.date;
            const version = json.version || '';

            await dbPut('maps', { id, name, date: dateStr, version, data: json });
            await renderMaps();
            await openMap(id); // Сразу открываем новую карту
        },
        saveLibrary: async function(fileName, json) {
            const id = Date.now().toString();
            
            let name = fileName;
            let dateStr = new Date().toLocaleString();
            let version = '';
            
            if (!Array.isArray(json)) {
                if (json.name) name = json.name;
                if (json.timestamp) dateStr = new Date(json.timestamp).toLocaleString();
                else if (json.date) dateStr = json.date;
                if (json.version) version = json.version;
            }

            await dbPut('libraries', { id, name, date: dateStr, version, active: true, data: json });
            await renderLibraries();
            await rebuildLibraries(); // Сразу пересобираем
        },
        showModal: async function() {
            document.getElementById('dataManagerModal').classList.remove('hidden');
            await renderMaps();
            await renderLibraries();
        }
    };

})();
// ВАЖНО: Убедитесь, что ниже этой строки пусто. Удалите все лишние скобки и текст!