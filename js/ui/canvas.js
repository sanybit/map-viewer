/**
 * МОДУЛЬ ХОЛСТА (Навигация, Отрисовка)
 * Обработка мыши (pan/zoom) и Touch-событий мобильных (pan/pinch-to-zoom)
 */
window.CanvasModule = (function() {
    let container, canvas;
    let panX = 0, panY = 0, scale = 1;
    
    // Состояния для мыши
    let isDragging = false, startX, startY;
    
    // Состояния для Touch
    let lastPinchDistance = null, lastPinchCenterX = null, lastPinchCenterY = null;
    let currentMapData = null;
    let hasDragged = false, dragStartX = 0, dragStartY = 0;

    function init() {
        container = document.getElementById('canvasContainer');
        canvas = document.getElementById('canvas');

        // Подписываемся на обновление данных
        window.ViewerApp.modules.state.subscribe(renderMap);

        setupMouseEvents();
        setupTouchEvents();
        
        // Адаптация при ресайзе
        window.addEventListener('resize', updateTransform);
    }

    function renderMap() {
        canvas.innerHTML = '';
        const elements = window.ViewerApp.modules.state.getMapElements();
        const mapData = window.ViewerApp.modules.state.getMapData();
        
        // Обновление заголовка карты
        const headerTitle = document.getElementById('headerTitle');
        if (headerTitle && mapData) {
            let titleText = mapData.name || 'Карта без названия';
            if (mapData.timestamp) {
                const shortDate = new Date(mapData.timestamp).toLocaleDateString('ru-RU');
                titleText += ` (${shortDate})`;
            }
            headerTitle.textContent = titleText;
        }

        if (!elements || elements.length === 0) {
            console.warn('⚠️ В карте нет элементов для отрисовки!');
            return;
        }

        // Установка размеров холста, если они есть в карте
        if (mapData && mapData.canvas) {
            canvas.style.width = mapData.canvas.width + 'px';
            canvas.style.height = mapData.canvas.height + 'px';
        } else if (mapData && mapData.settings) {
            canvas.style.width = (mapData.settings.canvasWidth || 5000) + 'px';
            canvas.style.height = (mapData.settings.canvasHeight || 5000) + 'px';
        } else {
            canvas.style.width = '5000px';
            canvas.style.height = '5000px';
        }

        let renderedCount = 0;

        function renderElementNode(elData, parentNode) {
            // Пропускаем элементы из скрытых слоев
            if (elData.layerId && !window.ViewerApp.modules.state.isLayerVisible(elData.layerId)) {
                return;
            }

            const isGroup = elData.type === 'group' || elData.type === 'Group' || 
                            (elData.elements && Array.isArray(elData.elements) && 
                            !window.ViewerApp.modules.state.getLibraryItem(elData.type));

            const elNode = document.createElement('div');
            elNode.className = 'element' + (isGroup ? ' group' : '');
            elNode.dataset.id = elData.id || '';
            
            elNode.style.left = (elData.x || 0) + 'px';
            elNode.style.top = (elData.y || 0) + 'px';
            
            var opacityVal = (elData.properties && elData.properties.opacity !== undefined) ? elData.properties.opacity : elData.opacity;
            if (opacityVal !== undefined) {
                elNode.style.opacity = opacityVal;
            }
            
            // Применяем порядок наложения (z-index)
            if (elData.order !== undefined) {
                elNode.style.zIndex = elData.order;
            }

            if (isGroup) {
                elNode.style.pointerEvents = 'none'; // Кликаем сквозь группу по самим элементам
                elNode.style.width = elData.width ? elData.width + 'px' : '0px';
                elNode.style.height = elData.height ? elData.height + 'px' : '0px';

                let children = elData.elements || elData.children || [];
                if (Array.isArray(children)) {
                    children.forEach(child => renderElementNode(child, elNode));
                }
            } else {
                let libItem = window.ViewerApp.modules.state.getLibraryItem(elData.type);
                if (!libItem && elData.libraryId) {
                    libItem = window.ViewerApp.modules.state.getLibraryItem(elData.libraryId);
                }

                if (!libItem) {
                    libItem = { width: 50, height: 50, svgTemplate: `<div style="border: 2px dashed red; width: 100%; height: 100%; background: rgba(255,0,0,0.1); font-size: 10px; display:flex; align-items:center; justify-content:center; text-align:center;">${elData.type || elData.name || '?'}</div>` };
                }

                elNode.style.width = (elData.width || libItem.width || 50) + 'px';
                elNode.style.height = (elData.height || libItem.height || 50) + 'px';
                elNode.innerHTML = libItem.svgTemplate || libItem.svg || libItem.content || '';
                elNode.style.pointerEvents = 'auto';

                elNode.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (hasDragged) return; // Игнорируем клик, если было перетаскивание
                    window.ViewerApp.modules.modal.showElementInfo(elData);
                });
            }

            // === ДОБАВЛЯЕМ ПОДПИСЬ ДЛЯ ВСЕХ ЭЛЕМЕНТОВ (ВКЛЮЧАЯ ГРУППЫ) ===
            const labelNode = document.createElement('div');
            labelNode.className = 'element-label';
            labelNode.textContent = elData.name || elData.type || 'Без названия';
            
            let tOpts = {};
            let rawOpts = elData.textOptions || (elData.properties && elData.properties.textOptions);
            if (typeof rawOpts === 'string') {
                try { tOpts = JSON.parse(rawOpts); } catch (e) { console.warn('Ошибка парсинга textOptions', e); }
            } else if (rawOpts && typeof rawOpts === 'object') {
                tOpts = rawOpts;
            }
            
            labelNode.style.position = 'absolute';
            labelNode.style.zIndex = '999999';
            labelNode.style.whiteSpace = 'nowrap';
            
            // Если это группа, разрешаем кликать прямо по тексту (сама группа прозрачна для кликов)
            if (isGroup) {
                labelNode.style.pointerEvents = 'auto';
                labelNode.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (hasDragged) return;
                    window.ViewerApp.modules.modal.showElementInfo(elData);
                });
            }
            
            let p = (tOpts.position || tOpts.placement || '').toString().toLowerCase().trim();
            
            if (tOpts.show === false || tOpts.show === 'false' || 
                tOpts.visible === false || tOpts.visible === 'false' || 
                tOpts.display === 'none' || tOpts.display === false ||
                p === 'none' || p === 'hidden' || p === 'отключить' || p === 'off') {
                labelNode.style.display = 'none';
            }
            
            if (tOpts.size || tOpts.fontSize) labelNode.style.fontSize = parseFloat(tOpts.size || tOpts.fontSize) + 'px';
            if (tOpts.color || tOpts.fill) labelNode.style.color = tOpts.color || tOpts.fill;
            if (tOpts.fontFamily) labelNode.style.fontFamily = tOpts.fontFamily;
            if (tOpts.bold) labelNode.style.fontWeight = 'bold';
            if (tOpts.italic) labelNode.style.fontStyle = 'italic';
            if (tOpts.align) labelNode.style.textAlign = tOpts.align;
            
            // Убираем фон под шрифтом (с !important для абсолютной надежности)
            labelNode.style.setProperty('background', 'none', 'important');
            labelNode.style.setProperty('background-color', 'transparent', 'important');
            labelNode.style.setProperty('border', 'none', 'important');
            labelNode.style.setProperty('box-shadow', 'none', 'important');
            labelNode.style.setProperty('text-shadow', 'none', 'important');
            labelNode.style.setProperty('padding', '0', 'important');
            labelNode.style.setProperty('margin', '0', 'important');
            
            // ЕДИНООБРАЗНАЯ МАТЕМАТИКА ПОЗИЦИОНИРОВАНИЯ (Золотой стандарт для Viewer и Editor)
            let ox = parseFloat(tOpts.offsetX !== undefined ? tOpts.offsetX : (tOpts.x || 0));
            let oy = parseFloat(tOpts.offsetY !== undefined ? tOpts.offsetY : (tOpts.y || 0));
            
            let scaleX = elData.mirrored ? -1 : 1;
            let baseTransform = `scaleX(${scaleX})`;
            
            const GAP = 5; // Базовый отступ текста от края элемента
            
            // Сбрасываем возможные конфликты стилей
            labelNode.style.bottom = 'auto';
            labelNode.style.right = 'auto';
            
            if (p === 'top' || p === 'сверху') {
                labelNode.style.top = '0px';
                labelNode.style.left = '50%';
                labelNode.style.transform = `${baseTransform} translate(calc(-50% + ${ox}px), calc(-100% - ${GAP}px + ${oy}px))`;
                labelNode.style.textAlign = 'center';
            } else if (p === 'left' || p === 'слева' || p === 'с лева') {
                labelNode.style.top = '50%';
                labelNode.style.left = '0px';
                labelNode.style.transform = `${baseTransform} translate(calc(-100% - ${GAP}px + ${ox}px), calc(-50% + ${oy}px))`;
                labelNode.style.textAlign = 'right';
            } else if (p === 'right' || p === 'справа' || p === 'с права') {
                labelNode.style.top = '50%';
                labelNode.style.left = '100%';
                labelNode.style.transform = `${baseTransform} translate(calc(${GAP}px + ${ox}px), calc(-50% + ${oy}px))`;
                labelNode.style.textAlign = 'left';
            } else if (p === 'inside' || p === 'center' || p === 'внутри') {
                labelNode.style.left = '50%';
                labelNode.style.top = '50%';
                labelNode.style.transform = `${baseTransform} translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px))`;
                labelNode.style.textAlign = 'center';
            } else {
                // По умолчанию (снизу)
                labelNode.style.top = '100%';
                labelNode.style.left = '50%';
                labelNode.style.transform = `${baseTransform} translate(calc(-50% + ${ox}px), calc(${GAP}px + ${oy}px))`;
                labelNode.style.textAlign = 'center';
            }
            
            // Если заданы абсолютные координаты left/top (переопределяют выравнивание)
            if (tOpts.left !== undefined && tOpts.top !== undefined) { 
                labelNode.style.left = parseFloat(tOpts.left) + 'px'; 
                labelNode.style.top = parseFloat(tOpts.top) + 'px'; 
                labelNode.style.transform = baseTransform; 
            }

            elNode.appendChild(labelNode);

            if (elData.rotation) elNode.style.transform = `rotate(${elData.rotation}deg)`;
            parentNode.appendChild(elNode);
            renderedCount++;
        }

        elements.forEach(elData => {
            renderElementNode(elData, canvas);
        });

        // Сброс трансформации ТОЛЬКО при загрузке совершенно новой карты
        if (currentMapData !== mapData) {
            const cWidth = container.clientWidth || window.innerWidth;
            const cHeight = container.clientHeight || window.innerHeight;
            const canvasW = parseFloat(canvas.style.width) || 5000;
            const canvasH = parseFloat(canvas.style.height) || 5000;
            
            // Вычисляем масштаб так, чтобы вся карта поместилась на экране
            const scaleX = cWidth / canvasW;
            const scaleY = cHeight / canvasH;
            scale = Math.max(0.01, Math.min(scaleX, scaleY, 1)); // Не увеличиваем карту больше 1:1
            
            // Центрируем холст
            panX = (cWidth - canvasW * scale) / 2;
            panY = (cHeight - canvasH * scale) / 2;
            
            currentMapData = mapData;
        }
        updateTransform();
    }

    function updateTransform() {
        canvas.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
    }

    // Внешний метод для модуля поиска
    function focusOnElement(elData) {
        if (!elData.x || !elData.y) return;
        const cWidth = container.clientWidth;
        const cHeight = container.clientHeight;
        
        // Центрируем элемент
        panX = (cWidth / 2) - (elData.x * scale);
        panY = (cHeight / 2) - (elData.y * scale);
        updateTransform();

        // Подсветка
        const node = canvas.querySelector(`.element[data-id="${elData.id}"]`);
        if (node) {
            node.classList.add('highlight');
            setTimeout(() => node.classList.remove('highlight'), 3000);
        }
    }

    // --- СОБЫТИЯ МЫШИ ---
    function setupMouseEvents() {
        container.addEventListener('mousedown', e => {
            isDragging = true;
            hasDragged = false;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            startX = e.clientX - panX;
            startY = e.clientY - panY;
        });
        window.addEventListener('mousemove', e => {
            if (!isDragging) return;
            // Если сдвинулись больше чем на 5 пикселей — считаем это перетаскиванием
            if (Math.abs(e.clientX - dragStartX) > 5 || Math.abs(e.clientY - dragStartY) > 5) {
                hasDragged = true;
            }
            panX = e.clientX - startX;
            panY = e.clientY - startY;
            updateTransform();
        });
        window.addEventListener('mouseup', () => isDragging = false);
        
        container.addEventListener('wheel', e => {
            e.preventDefault();
            const zoomIntensity = 0.1;
            const delta = e.deltaY > 0 ? -zoomIntensity : zoomIntensity;
            const newScale = Math.max(0.01, Math.min(scale + delta, 5));
            
            // Зум в точку курсора
            const rect = container.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;
            
            panX = mouseX - (mouseX - panX) * (newScale / scale);
            panY = mouseY - (mouseY - panY) * (newScale / scale);
            scale = newScale;
            
            updateTransform();
        });
    }

    // --- СОБЫТИЯ TOUCH (МОБИЛЬНЫЕ) ---
    function setupTouchEvents() {
        container.addEventListener('touchstart', e => {
            hasDragged = false;
            if (e.touches.length === 1) {
                isDragging = true;
                dragStartX = e.touches[0].clientX;
                dragStartY = e.touches[0].clientY;
                startX = e.touches[0].clientX - panX;
                startY = e.touches[0].clientY - panY;
            } else if (e.touches.length === 2) {
                isDragging = false;
                hasDragged = true; // Щипок двумя пальцами тоже отменяет случайный клик
                lastPinchDistance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                lastPinchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                lastPinchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
            }
        }, { passive: false });

        container.addEventListener('touchmove', e => {
            if (e.cancelable) e.preventDefault(); // Отключаем дефолтную инерцию и скролл браузера
            if (e.touches.length === 1 && isDragging) {
                if (Math.abs(e.touches[0].clientX - dragStartX) > 5 || Math.abs(e.touches[0].clientY - dragStartY) > 5) {
                    hasDragged = true;
                }
                panX = e.touches[0].clientX - startX;
                panY = e.touches[0].clientY - startY;
                updateTransform();
            } else if (e.touches.length === 2) {
                hasDragged = true;
                
                const currentPinchDistance = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
                const currentPinchCenterX = (e.touches[0].clientX + e.touches[1].clientX) / 2;
                const currentPinchCenterY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
                
                const scaleRatio = currentPinchDistance / lastPinchDistance;
                const newScale = Math.max(0.01, Math.min(scale * scaleRatio, 5));
                
                const rect = container.getBoundingClientRect();
                const pinchLocalX = currentPinchCenterX - rect.left;
                const pinchLocalY = currentPinchCenterY - rect.top;
                
                // Плавно смещаем карту, если пальцы сдвинулись во время щипка
                panX += currentPinchCenterX - lastPinchCenterX;
                panY += currentPinchCenterY - lastPinchCenterY;
                
                // Зум строго относительно центра между пальцами
                panX = pinchLocalX - (pinchLocalX - panX) * (newScale / scale);
                panY = pinchLocalY - (pinchLocalY - panY) * (newScale / scale);
                
                scale = newScale;
                lastPinchDistance = currentPinchDistance;
                lastPinchCenterX = currentPinchCenterX;
                lastPinchCenterY = currentPinchCenterY;
                
                updateTransform();
            }
        }, { passive: false });

        container.addEventListener('touchend', e => {
            if (e.touches.length === 1) {
                // Если отпустили один палец, бесшовно переходим в режим перетаскивания оставшимся
                isDragging = true;
                startX = e.touches[0].clientX - panX;
                startY = e.touches[0].clientY - panY;
            } else {
                isDragging = false;
            }
        });
    }

    function getViewState() {
        return { panX, panY, scale };
    }

    function setViewState(x, y, s) {
        panX = x; panY = y; scale = s;
        updateTransform();
    }

    return { init, focusOnElement, getViewState, setViewState };
})();