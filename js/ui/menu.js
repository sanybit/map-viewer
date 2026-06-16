/**
 * МОДУЛЬ МЕНЮ
 * Управление загрузкой файлов и справкой
 */
window.MenuModule = (function() {
    let menuBtn, dropdownMenu, fileInput, helpBtn, printBtn, toggleHeaderBtn, header;

    function init() {
        menuBtn = document.getElementById('menuBtn');
        dropdownMenu = document.getElementById('dropdownMenu');
        fileInput = document.getElementById('fileInput');
        helpBtn = document.getElementById('helpBtn');
        printBtn = document.getElementById('printBtn');
        toggleHeaderBtn = document.getElementById('toggleHeaderBtn');
        header = document.querySelector('.header');

        // Динамически добавляем кнопку "Менеджер данных"
        const dataManagerBtn = document.createElement('div');
        dataManagerBtn.id = 'dataManagerBtn';
        dataManagerBtn.className = 'menu-item';
        dataManagerBtn.textContent = '🗄️ Менеджер данных';
        dropdownMenu.insertBefore(dataManagerBtn, helpBtn);

        menuBtn.addEventListener('click', () => {
            dropdownMenu.classList.toggle('hidden');
        });

        document.addEventListener('click', (e) => {
            if (!menuBtn.contains(e.target) && !dropdownMenu.contains(e.target)) {
                dropdownMenu.classList.add('hidden');
            }
        });

        fileInput.addEventListener('change', handleFilesLoad);

        dataManagerBtn.addEventListener('click', () => {
            dropdownMenu.classList.add('hidden');
            if (window.DataManagerModule) {
                window.DataManagerModule.showModal();
            }
        });

        helpBtn.addEventListener('click', () => {
            dropdownMenu.classList.add('hidden');
            window.ViewerApp.modules.modal.showHelp();
        });

        printBtn.addEventListener('click', () => {
            dropdownMenu.classList.add('hidden');
            window.print();
        });

        toggleHeaderBtn.addEventListener('click', () => {
            header.classList.toggle('hidden');
            window.dispatchEvent(new Event('resize')); // Вызываем перерасчет холста
        });
    }

    async function handleFilesLoad(e) {
        const files = Array.from(e.target.files);
        dropdownMenu.classList.add('hidden');

        for (const file of files) {
            try {
                const text = await file.text();
                const json = JSON.parse(text);
                
                // Примитивная эвристика для различения карты и библиотеки
                // Карта обычно содержит слои или параметры холста
                if (json.layers || file.name.toLowerCase().includes('map') || file.name.toLowerCase().includes('карта')) {
                    if (window.DataManagerModule) {
                        await window.DataManagerModule.saveMap(file.name.replace('.json', ''), json);
                    }
                } else if (file.name.toLowerCase().includes('library') || json.elements || Array.isArray(json)) {
                    if (window.DataManagerModule) {
                        await window.DataManagerModule.saveLibrary(file.name.replace('.json', ''), json);
                    }
                } else {
                    // Фолбек - если структура неизвестна
                    if (window.DataManagerModule) {
                        await window.DataManagerModule.saveMap(file.name.replace('.json', ''), json);
                    }
                }
            } catch (err) {
                console.error("Ошибка чтения файла", file.name, err);
                alert("Ошибка чтения файла " + file.name);
            }
        }
        fileInput.value = ""; // сброс инпута
    }

    return { init };
})();