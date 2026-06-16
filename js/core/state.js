/**
 * МОДУЛЬ СОСТОЯНИЯ
 * Хранит текущую загруженную карту и библиотеку, оповещает подписчиков
 */
window.StateModule = (function() {
    let mapData = null;
    let libraryData = null;
    let hiddenLayers = new Set();
    let subscribers = [];

    // Вспомогательная функция для извлечения плоского списка всех элементов из карты
    function extractAllElements(data) {
        console.log('🔍 Извлечение элементов из карты...', data);
        if (!data) return [];

        let elementsMap = new Map();

        // Умный рекурсивный поиск: найдёт элементы в любой структуре JSON
        function extract(obj, currentLayerId) {
            if (!obj || typeof obj !== 'object') return;
            
            if (Array.isArray(obj)) {
                obj.forEach(item => extract(item, currentLayerId));
                return;
            }
            
            let nextLayerId = currentLayerId;
            if (obj.elements && obj.id && obj.name) {
                nextLayerId = obj.id;
            }

            // Признак элемента: есть тип/ID библиотеки и хотя бы одна координата или размер
            const isGroup = obj.type === 'group' || obj.type === 'Group';
            const isElement = (obj.type || obj.libraryId) && (obj.x !== undefined || obj.y !== undefined || obj.width !== undefined);
            
            if (isElement || isGroup) {
                let id = obj.id || Math.random().toString(36).substr(2, 9);
                if (nextLayerId && !obj.layerId) {
                    obj.layerId = nextLayerId;
                }
                elementsMap.set(id, obj);
                return; // Нашли цельный элемент или группу, внутрь НЕ идем, отдаем целиком
            }
            
            // Обходим абсолютно все свойства объекта (словари, слои, массивы)
            for (let key in obj) {
                // Пропускаем гигантские технические поля (в т.ч. SVG), чтобы не тратить ресурсы
                if (key === 'svgTemplate' || key === 'svg' || key === 'content') continue;
                if (typeof obj[key] === 'object') extract(obj[key], nextLayerId);
            }
        }

        extract(data, null);
        const result = Array.from(elementsMap.values());
        console.log(`✅ Извлечено элементов: ${result.length}`);
        
        if (result.length === 0) {
            console.warn('⚠️ Элементы не найдены. Ключи в корне:', Object.keys(data));
        }
        
        return result;
    }

    // Вспомогательная функция для создания словаря библиотеки (для быстрого поиска SVG)
    function createLibraryMap(data) {
        console.log('🔍 Обработка библиотеки...', data);
        const dict = {};
        if (!data) return dict;
        let items = [];
        if (Array.isArray(data)) items = data;
        else if (data.elements && Array.isArray(data.elements)) items = data.elements;
        else if (data.items && Array.isArray(data.items)) items = data.items;
        else items = Object.values(data);

        items.forEach(item => {
            if (item && item.type) dict[item.type] = item;
            if (item && item.id) dict[item.id] = item; // Подстраховка для связи по ID
        });
        console.log(`✅ Создан словарь библиотеки. Уникальных типов: ${Object.keys(dict).length}`);
        return dict;
    }

    return {
        setMap: function(data) {
            console.log('🔄 Обновление данных карты в State');
            mapData = data;
            hiddenLayers.clear(); // Сброс видимости слоев при новой карте
            this.notify();
        },
        setLibrary: function(data) {
            console.log('🔄 Обновление данных библиотеки в State');
            libraryData = createLibraryMap(data);
            this.notify();
        },
        getMapElements: function() {
            return extractAllElements(mapData);
        },
        getLibraryItem: function(type) {
            return libraryData ? libraryData[type] : null;
        },
        getLayers: function() {
            return mapData && mapData.layers ? mapData.layers : [];
        },
        toggleLayer: function(layerId) {
            if (hiddenLayers.has(layerId)) {
                hiddenLayers.delete(layerId);
            } else {
                hiddenLayers.add(layerId);
            }
            this.notify();
        },
        isLayerVisible: function(layerId) {
            return !hiddenLayers.has(layerId);
        },
        getMapData: () => mapData,
        subscribe: function(callback) {
            subscribers.push(callback);
        },
        notify: function() {
            console.log('📢 Оповещение модулей об обновлении данных (карта + библиотека)');
            // Если загружены и карта, и библиотека - обновляем холст
            if (mapData && libraryData && Object.keys(libraryData).length > 0) {
                subscribers.forEach(cb => cb());
            }
        }
    };
})();