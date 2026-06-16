/**
 * МОДУЛЬ ПОИСКА
 * Поиск по любым свойствам элемента
 */
window.SearchModule = (function() {
    let searchInput, searchResults;

    function init() {
        searchInput = document.getElementById('searchInput');
        searchResults = document.getElementById('searchResults');

        searchInput.addEventListener('input', (e) => {
            const query = e.target.value.toLowerCase().trim();
            if (query.length < 2) {
                searchResults.classList.add('hidden');
                return;
            }
            performSearch(query);
        });

        // Скрытие при клике вне
        document.addEventListener('click', e => {
            if (!searchInput.contains(e.target) && !searchResults.contains(e.target)) {
                searchResults.classList.add('hidden');
            }
        });
    }

    function performSearch(query) {
        const elements = window.ViewerApp.modules.state.getMapElements();
        
        // Ищем вхождение строки в JSON представление элемента (самый простой поиск по всем полям)
        const matches = elements.filter(el => {
            const str = JSON.stringify(el).toLowerCase();
            return str.includes(query);
        });

        searchResults.innerHTML = '';
        if (matches.length > 0) {
            matches.forEach(match => {
                const div = document.createElement('div');
                div.className = 'search-result-item';
                div.textContent = match.name || match.type || 'Элемент';
                div.addEventListener('click', () => {
                    window.ViewerApp.modules.canvas.focusOnElement(match);
                    searchResults.classList.add('hidden');
                });
                searchResults.appendChild(div);
            });
            searchResults.classList.remove('hidden');
        }
    }
    return { init };
})();