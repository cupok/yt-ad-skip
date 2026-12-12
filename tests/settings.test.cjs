const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { loadBackground } = require('./helpers/background.cjs');

const root = path.join(__dirname, '..');
const settingsSource = fs.readFileSync(path.join(root, 'settings.js'), 'utf8');
const context = vm.createContext({});

vm.runInContext(settingsSource, context);

const { DEFAULTS, FIELDS, normalize } = context.YtAdSkipSettings;

test('missing, malformed, and partial stored settings preserve existing defaults', () => {
    assert.equal(DEFAULTS.closeDelay, 3000);
    assert.equal(DEFAULTS.autoSkipDelay, 3000);
    assert.equal(normalize({ closeDelay: 5000 }).closeDelay, 5000);
    assert.equal(normalize({ autoSkipDelay: 5000 }).autoSkipDelay, 5000);
    assert.equal(normalize({ closeDelay: 10000 }).closeDelay, 10000);

    for (const input of [undefined, null, 'bad data', []]) {
        assert.equal(JSON.stringify(normalize(input)), JSON.stringify(DEFAULTS));
    }

    assert.equal(normalize({ closeDelay: 2500 }).closeDelay, 2500);
    assert.equal(normalize({ closeDelay: 2500 }).autoSkipDelay, 3000);
});

test('out-of-range and nonnumeric delay values cannot reach timers', () => {
    for (const [key, field] of Object.entries(FIELDS)) {
        for (const invalid of [-1, NaN, Infinity, '5000', null, field.max + 1]) {
            assert.equal(normalize({ [key]: invalid })[key], field.default);
        }
    }

    assert.equal(normalize({ unknown: 1 }).unknown, undefined);
    assert.equal(normalize({ autoSkipDelay: 0 }).autoSkipDelay, 0);
    assert.equal(normalize({ chatOpenDelay: 0 }).chatOpenDelay, 0);
    assert.equal(normalize({ closeDelay: 0 }).closeDelay, 0);
    assert.equal(normalize({ answerTimeout: 0 }).answerTimeout, DEFAULTS.answerTimeout);
});

test('debug settings preserve booleans and use the current default for old or malformed values', () => {
    assert.equal(DEFAULTS.debug, false);
    assert.equal(normalize({ debug: true }).debug, true);
    assert.equal(normalize({ debug: false }).debug, false);

    for (const debug of [undefined, null, 'false', 0, 1, {}]) {
        assert.equal(normalize({ debug }).debug, DEFAULTS.debug);
    }

    assert.equal(normalize({ closeDelay: 2500 }).debug, DEFAULTS.debug);
});

test('toolbar opens settings and shared configuration loads before the content script', () => {
    const manifest = require('../manifest.json');

    assert.equal(manifest.action.default_popup, 'settings.html');
    assert.equal(manifest.options_ui.page, 'settings.html');
    assert.deepEqual(manifest.content_scripts[0].js, ['settings.js', 'content.js']);

    for (const name of [
        'settings.html',
        'settings.css',
        'settings-ui.js',
        ...manifest.content_scripts[0].js,
    ]) {
        assert.ok(
            fs.existsSync(path.join(root, name)),
            `${name} must be included in the extension`
        );
    }
});

test('logs are exported only after an explicit export request', async () => {
    const h = loadBackground({ ytAutoTimestampsLogLines: ['test log line'] });

    assert.equal(h.downloads.length, 0);
    assert.equal(h.message({ type: 'unrelated' }).keepAlive, false);

    const exportRequest = h.message({ type: 'YT_AD_SKIP_EXPORT_LOG' });

    assert.equal(exportRequest.keepAlive, true);
    assert.equal((await exportRequest.response).ok, true);
    assert.equal(h.downloads.length, 1);
    assert.equal(h.downloads[0].filename, 'yt-ad-skip.log');
    assert.ok(decodeURIComponent(h.downloads[0].url).includes('test log line'));
});
