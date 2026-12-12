(() => {
    // Preserve the storage key so existing settings survive the rename.
    const STORAGE_KEY = 'ytAutoTimestampsSettings';
    // All runtime/storage durations are milliseconds; the settings form converts
    // them to seconds. Shared limits keep UI and content-script validation aligned.
    const FIELDS = Object.freeze({
        minVideoLength: { default: 180000, min: 0, max: 604800000 },
        minSegmentLength: { default: 20000, min: 0, max: 604800000 },
        chatOpenDelay: { default: 1000, min: 0, max: 600000 },
        closeDelay: { default: 3000, min: 0, max: 600000 },
        autoSkipDelay: { default: 3000, min: 0, max: 600000 },
        chatOpenRetryDelay: { default: 2000, min: 100, max: 600000 },
        chatTextareaTimeout: { default: 10000, min: 1000, max: 600000 },
        answerTimeout: { default: 30000, min: 1000, max: 600000 },
        answerStableDelay: { default: 1200, min: 100, max: 600000 },
    });
    const DEFAULTS = Object.freeze({
        ...Object.fromEntries(Object.entries(FIELDS).map(([key, field]) => [key, field.default])),
        debug: false,
    });

    // Validate each field independently so missing, stale, or malformed values
    // cannot reach timers. Invalid fields use defaults rather than coercing strings.
    function normalize(value) {
        const input = value && typeof value === 'object' ? value : {};

        const values = Object.fromEntries(
            Object.entries(FIELDS).map(([key, field]) => {
                const number = input[key];
                const valid =
                    typeof number === 'number' &&
                    Number.isFinite(number) &&
                    number >= field.min &&
                    number <= field.max;

                return [key, valid ? Math.round(number) : field.default];
            })
        );

        return {
            ...values,
            debug: typeof input.debug === 'boolean' ? input.debug : DEFAULTS.debug,
        };
    }

    globalThis.YtAdSkipSettings = Object.freeze({ STORAGE_KEY, FIELDS, DEFAULTS, normalize });
})();
