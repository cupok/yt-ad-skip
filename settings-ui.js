/* global chrome */
(() => {
    const { STORAGE_KEY, FIELDS, DEFAULTS, normalize } = globalThis.YtAdSkipSettings;
    const TRANSLATIONS = {
        en: {
            title: 'Settings',
            intro: 'Adjust the timing. All values are in seconds.',
            advanced: 'Advanced timing',
            save: 'Save settings',
            reset: 'Reset defaults',
            debugSection: 'Debug settings',
            logs: 'Troubleshooting',
            export: 'Export logs',
            debug: 'Debug logging',
            debugHint: 'Show diagnostic messages in the browser console.',
            saved: 'Saved.',
            restored: 'Default settings restored.',
            loadError: 'Could not load settings. Reopen this window to try again.',
            saveError: 'Could not save settings. Please try again.',
            exported: 'Log export requested.',
            exportError: 'Could not export logs. Please try again.',

            minVideoLength: [
                'Minimum video length',
                'Only analyze and skip in videos at least this long. Default: 180 seconds. Set to 0 for any length.',
            ],

            minSegmentLength: [
                'Minimum segment length',
                'Only skip sponsor, ad, and fundraising segments at least this long. Default: 20 seconds. Set to 0 for any length.',
            ],

            chatOpenDelay: ['Open chat after', 'Wait before opening the timestamp chat.'],

            closeDelay: [
                'Close chat after',
                'Wait after the AI response settles before closing the chat.',
            ],

            autoSkipDelay: [
                'Cancel button duration',
                'Seconds to cancel before the segment is skipped. Pauses with the video. Set to 0 to disable automatic skipping.',
            ],

            chatOpenRetryDelay: [
                'Retry opening chat after',
                'Wait before trying again if the chat button is unavailable.',
            ],

            chatTextareaTimeout: [
                'Wait for chat input',
                'Maximum wait for the chat input or answer panel to appear.',
            ],

            answerTimeout: ['Wait for an answer', 'Maximum wait for timestamp results.'],

            answerStableDelay: [
                'Answer settling delay',
                'Wait for a pause in the response before reading timestamps.',
            ],
        },

        uk: {
            title: 'Налаштування',
            intro: 'Налаштуйте затримки. Усі значення в секундах.',
            advanced: 'Додаткові затримки',
            save: 'Зберегти',
            reset: 'Відновити типові',
            debugSection: 'Налаштування налагодження',
            logs: 'Діагностика',
            export: 'Експортувати журнал',
            debug: 'Налагоджувальні повідомлення',
            debugHint: 'Показувати діагностичні повідомлення в консолі браузера.',
            saved: 'Збережено.',
            restored: 'Типові налаштування відновлено.',
            loadError: 'Не вдалося завантажити налаштування. Відкрийте це вікно знову.',
            saveError: 'Не вдалося зберегти налаштування. Спробуйте ще раз.',
            exported: 'Експорт журналу запитано.',
            exportError: 'Не вдалося експортувати журнал. Спробуйте ще раз.',

            minVideoLength: [
                'Мінімальна тривалість відео',
                'Аналізувати й пропускати лише у відео не коротших за це значення. Типово: 180 секунд. 0 — будь-яка тривалість.',
            ],

            minSegmentLength: [
                'Мінімальна тривалість сегмента',
                'Пропускати спонсорські, рекламні сегменти та збори коштів не коротші за це значення. Типово: 20 секунд. 0 — будь-яка тривалість.',
            ],

            chatOpenDelay: [
                'Відкрити чат через',
                'Затримка перед відкриттям чату з часовими мітками.',
            ],

            closeDelay: [
                'Закрити чат через',
                'Затримка після завершення відповіді ШІ перед закриттям чату.',
            ],

            autoSkipDelay: [
                'Час показу кнопки скасування',
                'Секунди для скасування перед пропусканням сегмента. Відлік зупиняється на паузі відео. Установіть 0, щоб вимкнути автопропуск.',
            ],

            chatOpenRetryDelay: [
                'Повторити відкриття через',
                'Затримка перед повторною спробою, якщо кнопка чату недоступна.',
            ],

            chatTextareaTimeout: [
                'Очікування поля чату',
                'Максимальний час очікування поля введення або панелі відповіді.',
            ],

            answerTimeout: ['Очікування відповіді', 'Максимальний час очікування часових міток.'],

            answerStableDelay: [
                'Пауза перед обробкою',
                'Очікування паузи у відповіді перед зчитуванням часових міток.',
            ],
        },

        ru: {
            title: 'Настройки',
            intro: 'Настройте задержки. Все значения в секундах.',
            advanced: 'Дополнительные задержки',
            save: 'Сохранить',
            reset: 'Сбросить настройки',
            debugSection: 'Настройки отладки',
            logs: 'Диагностика',
            export: 'Экспортировать журнал',
            debug: 'Отладочные сообщения',
            debugHint: 'Показывать диагностические сообщения в консоли браузера.',
            saved: 'Сохранено.',
            restored: 'Настройки по умолчанию восстановлены.',
            loadError: 'Не удалось загрузить настройки. Откройте это окно снова.',
            saveError: 'Не удалось сохранить настройки. Попробуйте ещё раз.',
            exported: 'Экспорт журнала запрошен.',
            exportError: 'Не удалось экспортировать журнал. Попробуйте ещё раз.',

            minVideoLength: [
                'Минимальная длительность видео',
                'Анализировать и пропускать только в видео не короче этого значения. По умолчанию: 180 секунд. 0 — любая длительность.',
            ],

            minSegmentLength: [
                'Минимальная длительность сегмента',
                'Пропускать спонсорские, рекламные сегменты и сборы средств не короче этого значения. По умолчанию: 20 секунд. 0 — любая длительность.',
            ],

            chatOpenDelay: [
                'Открыть чат через',
                'Задержка перед открытием чата с временными метками.',
            ],

            closeDelay: [
                'Закрыть чат через',
                'Задержка после завершения ответа ИИ перед закрытием чата.',
            ],

            autoSkipDelay: [
                'Время показа кнопки отмены',
                'Секунды для отмены перед пропуском сегмента. Отсчёт останавливается на паузе видео. Установите 0, чтобы отключить автопропуск.',
            ],

            chatOpenRetryDelay: [
                'Повторить открытие через',
                'Задержка перед повторной попыткой, если кнопка чата недоступна.',
            ],

            chatTextareaTimeout: [
                'Ожидание поля чата',
                'Максимальное время ожидания поля ввода или панели ответа.',
            ],

            answerTimeout: ['Ожидание ответа', 'Максимальное время ожидания временных меток.'],

            answerStableDelay: [
                'Пауза перед обработкой',
                'Ожидание паузы в ответе перед чтением временных меток.',
            ],
        },
    };
    // The extension settings page has no YouTube UI language to consult; use the
    // browser's first supported preference, reducing region tags to our label sets.
    const language =
        [...(navigator.languages || []), navigator.language]
            .map(
                (value) =>
                    String(value || '')
                        .toLowerCase()
                        .split(/[-_]/)[0]
            )
            .find((value) => Object.prototype.hasOwnProperty.call(TRANSLATIONS, value)) || 'en';
    const messages = TRANSLATIONS[language];
    const form = document.querySelector('#settings-form');
    const fields = document.querySelector('#settings-fields');
    const status = document.querySelector('#status');
    const exportButton = document.querySelector('#export');

    document.documentElement.lang = language;
    document.title = `YT Ad Skip · ${messages.title}`;

    document.querySelectorAll('[data-i18n]').forEach((element) => {
        element.textContent = messages[element.dataset.i18n];
    });

    // Build controls from the same schema used to validate stored preferences.
    // HTML numeric limits use seconds; round minimums up to a valid whole second.
    const primarySettingKeys = [
        'minVideoLength',
        'minSegmentLength',
        'chatOpenDelay',
        'closeDelay',
        'autoSkipDelay',
    ];

    for (const [key, field] of Object.entries(FIELDS)) {
        const row = document.createElement('div');

        row.className = 'field';

        const text = document.createElement('div');
        const label = document.createElement('label');

        label.htmlFor = key;
        label.textContent = messages[key][0];

        const hint = document.createElement('p');

        hint.id = `${key}-hint`;
        hint.textContent = messages[key][1];
        text.append(label, hint);

        const input = document.createElement('input');

        input.id = key;
        input.name = key;
        input.type = 'number';
        input.min = String(Math.ceil(field.min / 1000));
        input.max = String(field.max / 1000);
        input.step = '1';
        input.required = true;
        input.setAttribute('aria-describedby', hint.id);
        row.append(text, input);

        const isPrimarySetting = primarySettingKeys.includes(key);
        const fieldGroupSelector = isPrimarySetting ? '#main-fields' : '#advanced-fields';
        const fieldGroup = document.querySelector(fieldGroupSelector);

        fieldGroup.append(row);
    }

    let statusTimer;

    function showStatus(message, error = false) {
        // A new message gets its own full display period, replacing any old timer.
        clearTimeout(statusTimer);
        status.textContent = message;
        status.dataset.error = String(error);

        if (message) {
            statusTimer = setTimeout(() => {
                status.textContent = '';
            }, 3000);
        }
    }

    // Existing fractional-second settings remain valid in storage, but this form
    // displays whole seconds and must not round a value below its allowed minimum.
    function populate(values) {
        for (const [key, field] of Object.entries(FIELDS)) {
            form.elements.namedItem(key).value = String(
                Math.max(Math.ceil(field.min / 1000), Math.round(values[key] / 1000))
            );
        }

        form.elements.namedItem('debug').checked = values.debug;
    }

    function save(values, message) {
        // Prevent overlapping edits/writes; refresh the displayed values only on
        // success so a storage failure leaves the user's input available to retry.
        fields.disabled = true;

        chrome.storage.local.set({ [STORAGE_KEY]: values }, () => {
            const error = chrome.runtime.lastError;

            fields.disabled = false;

            if (error) {
                showStatus(messages.saveError, true);

                return;
            }

            populate(values);
            showStatus(message);
        });
    }

    form.addEventListener('input', () => showStatus(''));

    // Native invalid events do not bubble. Capture them to reveal invalid inputs
    // hidden inside a collapsed details section before the browser focuses them.
    form.addEventListener(
        'invalid',
        (event) => {
            const advanced = event.target.closest('details');

            if (advanced) {
                advanced.open = true;
            }
        },
        true
    );

    form.addEventListener('submit', (event) => {
        event.preventDefault();

        if (!form.reportValidity()) {
            return;
        }

        // Convert form seconds back to the millisecond schema before saving.
        const values = Object.fromEntries(
            Object.keys(FIELDS).map((key) => [
                key,
                Math.round(Number(form.elements.namedItem(key).value) * 1000),
            ])
        );

        values.debug = form.elements.namedItem('debug').checked;
        save(normalize(values), messages.saved);
    });

    document
        .querySelector('#reset')
        .addEventListener('click', () => save({ ...DEFAULTS }, messages.restored));

    // Export is a separate explicit action; opening or saving settings must not
    // download diagnostics. Disable the button until the background reply arrives.
    exportButton.addEventListener('click', () => {
        exportButton.disabled = true;

        chrome.runtime.sendMessage({ type: 'YT_AD_SKIP_EXPORT_LOG' }, (response) => {
            const error = chrome.runtime.lastError;

            exportButton.disabled = false;
            const exportFailed = Boolean(error || !response?.ok);
            const statusMessage = exportFailed ? messages.exportError : messages.exported;

            showStatus(statusMessage, exportFailed);
        });
    });

    // The HTML fieldset starts disabled. Enable it only after saved preferences
    // load successfully, preventing default values from overwriting unseen data.
    populate(DEFAULTS);

    chrome.storage.local.get({ [STORAGE_KEY]: DEFAULTS }, (result) => {
        const error = chrome.runtime.lastError;

        if (error) {
            showStatus(messages.loadError, true);

            return;
        }

        populate(normalize(result[STORAGE_KEY]));
        fields.disabled = false;
    });
})();
