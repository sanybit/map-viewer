/**
 * МОДУЛЬ МОДАЛЬНЫХ ОКОН
 * Отображение информации об элементе и справки
 */
window.ModalModule = (function() {
    let infoModal, infoModalBody;

    function init() {
        infoModal = document.getElementById('infoModal');
        infoModalBody = document.getElementById('infoModalBody');
        
        document.getElementById('closeInfoModal').addEventListener('click', () => {
            infoModal.classList.add('hidden');
        });
        
        infoModal.addEventListener('click', e => {
            if (e.target === infoModal) infoModal.classList.add('hidden');
        });
    }

    function showElementInfo(elementData) {
        let targetData = elementData;
        const mapData = window.ViewerApp.modules.state.getMapData();

        // Собираем все элементы карты в плоский словарь для поиска родителей и детей
        const allElemsMap = new Map();
        function collectAll(obj) {
            if (!obj || typeof obj !== 'object') return;
            if (Array.isArray(obj)) { obj.forEach(collectAll); return; }
            if (obj.id) allElemsMap.set(obj.id, obj);
            for (let key in obj) {
                if (key === 'svgTemplate' || key === 'svg' || key === 'content') continue;
                if (typeof obj[key] === 'object') collectAll(obj[key]);
            }
        }
        if (mapData) collectAll(mapData);

        // Убеждаемся, что у нас полные свежие данные из карты
        if (targetData.id && allElemsMap.has(targetData.id)) {
            targetData = allElemsMap.get(targetData.id);
        }

        // Ищем родительскую группу (кто содержит наш элемент)
        let foundParent = null;
        for (let [id, el] of allElemsMap.entries()) {
            let kids = el.children || el.elements;
            if (kids && Array.isArray(kids)) {
                for (let k of kids) {
                    let kId = (typeof k === 'object') ? k.id : k;
                    if (kId === targetData.id) {
                        foundParent = el;
                        break;
                    }
                }
            }
            if (foundParent) break;
        }

        // Строим таблицу свойств элемента
        let html = '<table class="info-table"><tbody>';
        
        // 1. Имя (name)
        if (targetData.name) {
            html += `<tr><th>Имя</th><td>${targetData.name}</td></tr>`;
        }
        
        // 2. Тип (type)
        if (targetData.type) {
            html += `<tr><th>Тип</th><td>${targetData.type}</td></tr>`;
        }
        
        // 3. Имя слоя
        if (targetData.layerId) {
            const layers = window.ViewerApp.modules.state.getLayers();
            const layer = layers.find(l => l.id === targetData.layerId);
            const layerName = layer ? layer.name : targetData.layerId;
            html += `<tr><th>Слой</th><td>${layerName}</td></tr>`;
        }
        
        // 4. Родитель (если элемент находится внутри группы)
        if (foundParent) {
            const parentName = foundParent.name || foundParent.type || 'Группа';
            html += `<tr><th>Родитель</th><td><a href="#" class="elem-link" data-id="${foundParent.id}">${parentName}</a></td></tr>`;
        }

        // 5. Свойства (properties / customFields)
        const props = targetData.properties || targetData.customFields;
        if (props && typeof props === 'object') {
            for (const [key, value] of Object.entries(props)) {
                if (key === 'textOptions') continue;
                const displayValue = typeof value === 'object' ? JSON.stringify(value) : value;
                html += `<tr><th>${key}</th><td>${displayValue}</td></tr>`;
            }
        }
        
        // 6. Имена дочерних элементов (с созданием кликабельных ссылок)
        const children = targetData.children || targetData.elements;
        if (children && Array.isArray(children) && children.length > 0) {
            const childLinks = children.map(c => {
                let childId = (typeof c === 'object') ? c.id : c;
                let childObj = allElemsMap.get(childId) || c;
                let childName = childObj.name || childObj.type || 'Без названия';
                if (!childId) return childName;
                return `<a href="#" class="elem-link" data-id="${childId}">${childName}</a>`;
            }).join('<br>');
            
            html += `<tr><th>Содержит</th><td>${childLinks}</td></tr>`;
        }
        
        html += '</tbody></table>';
        infoModalBody.innerHTML = html;
        document.getElementById('infoModalTitle').textContent = targetData.name || targetData.type || 'Свойства элемента';
        infoModal.classList.remove('hidden');

        // Вешаем обработчики на ссылки для навигации внутри окна
        const links = infoModalBody.querySelectorAll('.elem-link');
        links.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault(); // Отменяем скролл вверх
                const id = link.getAttribute('data-id');
                if (id && allElemsMap.has(id)) {
                    // Мгновенно перерисовываем окно с новыми данными
                    showElementInfo(allElemsMap.get(id));
                }
            });
        });
    }

    function showHelp() {
        const helpHtml = `
            <h3>Возможности Просмотрщика</h3><br>
            <ul>
				<li><b>Версия</b> v1.0.0</li>
                <li><b>Навигация:</b> Перетаскивание мышью (на ПК) или одним пальцем (на мобильных).</li>
                <li><b>Масштабирование:</b> Колесиком мыши (на ПК) или "щипком" двумя пальцами (на мобильных).</li>
                <li><b>Поиск:</b> Ищите элементы по любому полю (ID, названию, характеристикам).</li>
                <li><b>Информация:</b> Нажмите на любой элемент на карте, чтобы увидеть подробную информацию о нём (только чтение).</li>
            </ul>
        `;
        infoModalBody.innerHTML = helpHtml;
        document.getElementById('infoModalTitle').textContent = 'Справка';
        infoModal.classList.remove('hidden');
    }
    return { init, showElementInfo, showHelp };
})();