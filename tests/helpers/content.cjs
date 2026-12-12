const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createDOM, createClock, flush } = require('./browser.cjs');

/** @typedef {InstanceType<ReturnType<typeof createDOM>['HTMLElement']>} TestElement */
/** @typedef {InstanceType<ReturnType<typeof createDOM>['HTMLMediaElement']>} TestVideo */
/** @typedef {{start: number, end: number}} Segment */

/**
 * @typedef {Object} ContentSettings
 * @property {number} minVideoLength
 * @property {number} minSegmentLength
 * @property {number} chatOpenDelay
 * @property {number} closeDelay
 * @property {number} autoSkipDelay
 * @property {number} chatOpenRetryDelay
 * @property {number} chatTextareaTimeout
 * @property {number} answerTimeout
 * @property {number} answerStableDelay
 * @property {boolean} debug
 */

/**
 * Hooks are created by the injected VM source below, which IDEs cannot infer as
 * JavaScript declarations. Describe their contract at this boundary while keeping
 * production functions private to the content script.
 * @typedef {Object} ContentTestAPI
 * @property {string} language
 * @property {TestElement|null} button
 * @property {ContentSettings} settings
 * @property {{
 *   runId: number,
 *   started: boolean,
 *   currentVideoSrc: string|null,
 *   activePlayer: TestVideo|null,
 *   segments: Segment[],
 *   chatOpenAttemptCount: number
 * }} state
 * @property {() => string} detectUserLanguage
 * @property {(language?: string) => {
 *   cancelAutoSkip: string, secondsUnit: string, sponsor: string, fundraising: string, topic: string
 * }} getTranslations
 * @property {() => string} getTimestampPrompt
 * @property {(text: string) => boolean} isSponsorLine
 * @property {(text: string) => boolean} isSkippableLine
 * @property {() => Segment[]} parseSegments
 * @property {() => Set<string>} collectExistingSkipLines
 * @property {(video: TestVideo) => void} updateSkipButton
 * @property {(localRunId: number) => Promise<void>} watchForAnswer
 * @property {() => Promise<void>} loadSettings
 * @property {() => void} bindSettingsChanges
 * @property {(delay?: number, resumePrompt?: boolean) => void} timestamps
 * @property {(localRunId: number, reason: string) => void} scheduleChatClose
 * @property {(localRunId: number, reason: string) => boolean} closeChat
 * @property {(selector: string, timeout: number, localRunId: number) => Promise<TestElement|null>} waitForElement
 * @property {(localRunId: number) => Promise<void>} sendPrompt
 * @property {(element: TestElement, value: string) => void} setTextInputValue
 * @property {(video: TestVideo) => string[]} getStartBlockReasons
 * @property {(video: TestVideo) => void} bindPlayerEvents
 * @property {() => void} bindCurrentOrFutureVideo
 * @property {() => void} bindFullscreenChange
 * @property {() => void} bindNavigationEvents
 * @property {() => void} bindShortcuts
 * @property {() => void} bindGlobalErrorLogging
 * @property {() => void} reset
 * @property {(video: TestVideo) => void} start
 * @property {() => Promise<void>} init
 * @property {(message: string, ...details: unknown[]) => void} log
 * @property {(message: string, ...details: unknown[]) => void} logWarn
 * @property {(message: string, ...details: unknown[]) => void} logError
 * @property {(value: unknown, depth?: number, seen?: WeakSet<object>) => unknown} serializeLogValue
 * @property {(key: string, signature: string, interval?: number) => boolean} shouldLogThrottled
 * @property {() => Record<string, unknown>} getLogState
 * @property {(segments: Segment[]) => void} setSegments
 * @property {(video: TestVideo|null) => void} setActivePlayer
 * @property {() => void} ignoreExistingLines
 */

const root = path.join(__dirname, '..', '..');
const source = fs.readFileSync(path.join(root, 'content.js'), 'utf8');
const settingsSource = fs.readFileSync(path.join(root, 'settings.js'), 'utf8');
const SELECTORS = {
    ad: '#movie_player.ad-showing, #movie_player.ad-interrupting',
    chat: '[data-target-id="youchat_messages_section"]',
    open: 'ytd-watch-flexy[fullscreen] .you-chat-entrypoint-button button',
    close: 'ytd-watch-flexy[fullscreen] #visibility-button button',
    input: '.chatInputViewModelChatInputForm .chatInputViewModelChatInput',
    timestamp: '.ytwMarkdownDivTimestamp',
};

function loadContent({
    pageLanguage = '',
    languages = [],
    language = '',
    debug = false,
    logToFile = false,
    fillGrows = true,
    storedSettings,
    storageError,
    deliveryError,
    deliveryThrows,
} = {}) {
    const dom = createDOM();
    const clock = createClock();
    const { document, HTMLElement } = dom;

    document.documentElement.lang = pageLanguage;

    const container = new HTMLElement();

    document.queries.set('#player-container', [container]);

    const logs = [];
    const deliveries = [];
    const settingsListeners = [];
    const chrome = {
        runtime: {
            sendMessage(message, callback) {
                if (deliveryThrows) {
                    throw new Error(deliveryThrows);
                }

                deliveries.push(message);
                chrome.runtime.lastError = deliveryError && { message: deliveryError };

                try {
                    callback();
                } finally {
                    delete chrome.runtime.lastError;
                }
            },
        },

        storage: {
            local: {
                get(defaults, callback) {
                    const key = Object.keys(defaults)[0];

                    chrome.runtime.lastError = storageError;

                    try {
                        callback(
                            storedSettings === undefined ? defaults : { [key]: storedSettings }
                        );
                    } finally {
                        delete chrome.runtime.lastError;
                    }
                },
            },

            onChanged: {
                addListener(listener) {
                    settingsListeners.push(listener);
                },
            },
        },
    };
    const context = vm.createContext({
        ...dom,
        ...clock,
        Error,
        URL,
        chrome,
        navigator: { languages, language },
        console: Object.fromEntries(
            ['log', 'warn', 'error', 'debug'].map((level) => [
                level,
                (...args) => logs.push({ level, args }),
            ])
        ),
    });
    // Match the final startup call independently of source indentation. Only the
    // test VM replaces it; production exposes no test hooks or alternate startup.
    const startupCallPattern = /\n\s*void init\(\);\s*\n}\)\(\);\s*$/;

    assert.match(source, startupCallPattern, 'test harness must replace extension initialization');
    vm.runInContext(settingsSource, context, path.join(root, 'settings.js'));
    vm.runInContext(
        source
            // Keep offsets identical across flag variants for V8 coverage merging.
            .replace(
                'const LOG_TO_FILE = true;',
                `const LOG_TO_FILE = ${String(logToFile).padEnd(5)};`
            )
            .replace(
                'const FILL_GROWS = true;',
                `const FILL_GROWS = ${String(fillGrows).padEnd(5)};`
            )
            .replace(
                startupCallPattern,
                `
globalThis.extension = {
    detectUserLanguage, getTranslations, getTimestampPrompt, isSponsorLine, isSkippableLine,
    parseSegments, collectExistingSkipLines, updateSkipButton, watchForAnswer,
    loadSettings, bindSettingsChanges, timestamps, scheduleChatClose, closeChat,
    waitForElement, sendPrompt, setTextInputValue, getStartBlockReasons,
    bindPlayerEvents, bindCurrentOrFutureVideo, bindFullscreenChange,
    bindNavigationEvents, bindShortcuts, bindGlobalErrorLogging, reset, start, init,
    log, logWarn, logError, serializeLogValue, shouldLogThrottled, getLogState,

    get language() {
        return userLanguage;
    },

    get button() {
        return skipButton;
    },

    get settings() {
        return settings;
    },

    get state() {
        return {
            runId,
            started,
            currentVideoSrc,
            activePlayer,
            segments,
            chatOpenAttemptCount,
        };
    },

    setSegments(value) {
        segments = value;
    },

    setActivePlayer(value) {
        activePlayer = value;
    },

    ignoreExistingLines() {
        ignoredSkipLines = collectExistingSkipLines();
    },
};
})();`
            ),
        context,
        path.join(root, 'content.js')
    );

    /** @type {ContentTestAPI} */
    const extension = context.extension;

    extension.settings.debug = debug;

    /** @param {Array<{text: string, times?: Array<number|string|null>, paragraph?: boolean}>} lines */
    function setChat(lines) {
        const nodes = lines.map(({ text, times = [], paragraph = false }) => {
            const node = new HTMLElement(
                paragraph ? 'p' : 'li',
                paragraph ? text.replace(/\n/g, '') : text
            );
            const timestamps = times.map((time) => {
                const stamp = new HTMLElement('span');

                if (time !== null) {
                    stamp.setAttribute('data-time', time);
                }

                return stamp;
            });

            node.queries.set(SELECTORS.timestamp, timestamps);

            if (paragraph) {
                let timestampIndex = 0;

                node.childNodes = text.split(/(\n|\d+:\d{2}(?::\d{2})?)/).map((part) => {
                    if (part === '\n') {
                        return new HTMLElement('br');
                    }

                    if (/^\d+:\d{2}(?::\d{2})?$/.test(part)) {
                        const stamp = timestamps[timestampIndex++];

                        if (stamp) {
                            stamp.textContent = part;

                            return stamp;
                        }
                    }

                    return { textContent: part };
                });

                node.queries.set(
                    'br',
                    node.childNodes.filter((child) => child.tagName === 'BR')
                );
            }

            return node;
        });
        const chat = document.querySelector(SELECTORS.chat) || new HTMLElement();

        chat.textContent = lines.map((line) => line.text).join(' ');
        chat.queries.set('li, p', nodes);
        chat.queries.set(
            SELECTORS.timestamp,
            nodes.flatMap((node) => node.querySelectorAll(SELECTORS.timestamp))
        );

        document.queries.set(SELECTORS.chat, [chat]);

        return chat;
    }

    function changeSettings(value, area = 'local') {
        const key = context.YtAdSkipSettings.STORAGE_KEY;

        settingsListeners.forEach((listener) => listener({ [key]: { newValue: value } }, area));
    }

    function mount(selector, element) {
        document.queries.set(selector, element ? [element] : []);

        return element;
    }

    function fullscreen() {
        return (document.fullscreenElement = new HTMLElement());
    }

    function video(properties = {}) {
        return Object.assign(new dom.HTMLMediaElement(), properties);
    }

    // Shared lifecycle setup: enter a known sponsor range with a pending skip so
    // source-change and navigation tests can focus on preserving/resetting state.
    function startCancellableSegment() {
        fullscreen();

        const player = video({ currentTime: 45 });

        extension.bindPlayerEvents(player);
        player.dispatchEvent(new dom.Event('play'));
        extension.setSegments([{ start: 30, end: 60 }]);
        extension.updateSkipButton(player);

        return { video: player, button: extension.button };
    }

    return {
        ...dom,
        ...clock,
        extension,
        context,
        chrome,
        container,
        setChat,
        changeSettings,
        mount,
        fullscreen,
        video,
        startCancellableSegment,
        logs,
        deliveries,
        flush,
        SELECTORS,
    };
}

module.exports = { loadContent };
