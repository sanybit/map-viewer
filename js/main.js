/**
 * ТОЧКА ВХОДА ПРИЛОЖЕНИЯ
 * Инициализирует глобальный объект и запускает все модули
 */
window.ViewerApp = {
    modules: {}
};

window.ViewerApp.init = async function() {
    console.log('🔄 Начало инициализации просмотрщика...');
    try {
        if (!window.StateModule) throw new Error('StateModule не загружен');
        this.modules.state = window.StateModule;
        
        if (!window.CanvasModule) throw new Error('CanvasModule не загружен');
        this.modules.canvas = window.CanvasModule;
        this.modules.canvas.init();

        if (!window.ModalModule) throw new Error('ModalModule не загружен');
        this.modules.modal = window.ModalModule;
        this.modules.modal.init();

        if (!window.MenuModule) throw new Error('MenuModule не загружен');
        this.modules.menu = window.MenuModule;
        this.modules.menu.init();
        console.log('✅ Меню инициализировано');

        if (!window.SearchModule) throw new Error('SearchModule не загружен');
        this.modules.search = window.SearchModule;
        this.modules.search.init();

        if (!window.LayersModule) throw new Error('LayersModule не загружен');
        this.modules.layers = window.LayersModule;
        this.modules.layers.init();

        if (window.DataManagerModule) {
            console.log('📂 Запуск Менеджера данных...');
            await window.DataManagerModule.init();
        }
        
        console.log('🚀 Просмотрщик успешно запущен');
    } catch (error) {
        console.error('❌ Ошибка инициализации:', error);
        alert('Ошибка инициализации просмотрщика.\nПроверьте консоль (F12) для деталей.');
    }
};

document.addEventListener('DOMContentLoaded', () => {
    window.ViewerApp.init();
});

// Глобальный перехват ошибок
window.addEventListener('error', (e) => {
    console.error('💥 Критическая ошибка:', e.message, 'в файле', e.filename, 'строка', e.lineno);
});