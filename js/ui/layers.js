/**
 * МОДУЛЬ СЛОЕВ
 * Управление отображением слоев карты
 */
window.LayersModule = (function() {
    let layersBtn, layersDropdown;

    function init() {
        layersBtn = document.getElementById('layersBtn');
        layersDropdown = document.getElementById('layersDropdown');

        layersBtn.addEventListener('click', () => {
            layersDropdown.classList.toggle('hidden');
        });

        document.addEventListener('click', (e) => {
            if (!layersBtn.contains(e.target) && !layersDropdown.contains(e.target)) {
                layersDropdown.classList.add('hidden');
            }
        });

        // Подписываемся на обновление данных
        window.ViewerApp.modules.state.subscribe(renderLayersMenu);
    }

    function renderLayersMenu() {
        layersDropdown.innerHTML = '';
        const layers = window.ViewerApp.modules.state.getLayers();

        if (!layers || layers.length === 0) {
            layersDropdown.innerHTML = '<div style="padding: 15px; font-size: 13px; color: #666; text-align: center;">Слои не найдены</div>';
            return;
        }

        layers.forEach(layer => {
            const isVisible = window.ViewerApp.modules.state.isLayerVisible(layer.id);
            
            const label = document.createElement('label');
            label.className = 'menu-item';
            label.style.display = 'flex';
            label.style.alignItems = 'center';
            label.style.gap = '10px';

            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            checkbox.checked = isVisible;
            checkbox.style.cursor = 'pointer';
            checkbox.addEventListener('change', () => {
                window.ViewerApp.modules.state.toggleLayer(layer.id);
            });

            const text = document.createElement('span');
            text.textContent = layer.name || 'Безымянный слой';
            text.style.flex = '1';
            text.style.overflow = 'hidden';
            text.style.textOverflow = 'ellipsis';
            text.style.whiteSpace = 'nowrap';

            label.appendChild(checkbox);
            label.appendChild(text);
            layersDropdown.appendChild(label);
        });
    }

    return { init };
})();