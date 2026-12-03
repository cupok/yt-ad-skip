const assert = require('node:assert/strict');
const test = require('node:test');
const { loadContent } = require('./helpers/content.cjs');

for (const [minimum, duration, starts] of [[300000, 299, false], [300000, 300, true], [0, 60, true]]) {
    test(`saved video minimum ${minimum / 1000}s controls startup for a ${duration}s video`, async () => {
        const h = loadContent({ storedSettings: { minVideoLength: minimum } });
        await h.extension.loadSettings();
        h.fullscreen();
        const video = h.video({ duration });
        h.extension.bindPlayerEvents(video);
        video.dispatchEvent(new h.Event('play'));
        assert.equal(h.extension.state.started, starts);
    });
}

for (const [name, properties, fullscreen, reason] of [
    ['outside fullscreen', {}, false, 'not-fullscreen'],
    ['a video that is not ready', { readyState: 2 }, true, 'ready-state-2'],
    ['a short video', { duration: 179 }, true, 'duration-too-short-179'],
    ['a live stream', { duration: Infinity }, true, 'duration-Infinity'],
    ['an unknown duration', { duration: NaN }, true, 'duration-NaN'],
]) {
    test(`player does not start for ${name}`, () => {
        const h = loadContent({ debug: true });
        if (fullscreen) h.fullscreen();
        const video = h.mount('video', h.video(properties));
        h.extension.bindPlayerEvents(video);
        video.dispatchEvent(new h.Event('play'));
        h.extension.bindFullscreenChange();
        h.document.dispatchEvent(new h.Event('fullscreenchange'));
        assert.equal(h.extension.state.started, false);
        assert.equal(h.timers.size, 0);
        const blocked = h.logs.filter(({ args }) => args[1].startsWith('start gate blocked'));
        assert.equal(blocked.length, 2);
        assert.ok(blocked.every(({ level, args }) => level === 'log' && args[2].details.reasons.includes(reason)));
        assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
    });
}

test('a video starts normally once its loading blockers clear', () => {
    const h = loadContent({ debug: true });
    h.fullscreen();
    const video = h.video({ readyState: 0, duration: NaN });
    h.extension.bindPlayerEvents(video);
    video.dispatchEvent(new h.Event('loadedmetadata'));
    assert.equal(h.extension.state.started, false);
    video.readyState = 3;
    video.duration = 600;
    video.dispatchEvent(new h.Event('durationchange'));
    assert.equal(h.extension.state.started, true);
    assert.equal(h.timers.size, 1);
    assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
});

test('a long pre-roll ad cannot start chat, including on entering fullscreen', () => {
    const h = loadContent();
    h.fullscreen();
    const video = h.mount('video', h.video({ duration: 600 }));
    h.mount(h.SELECTORS.ad, new h.HTMLElement());
    h.extension.bindPlayerEvents(video);
    h.extension.bindFullscreenChange();
    video.dispatchEvent(new h.Event('play'));
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    assert.equal(h.extension.state.started, false);
    assert.equal(h.timers.size, 0);
    h.mount(h.SELECTORS.ad, null);
    video.dispatchEvent(new h.Event('timeupdate'));
    assert.equal(h.extension.state.started, true);
    assert.equal(h.timers.size, 1);
});

test('startup diagnostics from time updates remain throttled', async () => {
    const h = loadContent({ debug: true });
    const video = h.video({ readyState: 2 });
    h.extension.bindPlayerEvents(video);
    for (let i = 0; i < 10; i++) video.dispatchEvent(new h.Event('timeupdate'));
    const blocked = () => h.logs.filter(({ args }) => args[1] === 'start gate blocked from player event');
    assert.equal(blocked().length, 1);
    await h.advance(10000);
    video.dispatchEvent(new h.Event('timeupdate'));
    assert.equal(blocked().length, 2);
    assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
});

for (const event of ['loadedmetadata', 'durationchange', 'play', 'timeupdate', 'seeking', 'seeked']) {
    test(`${event} starts an eligible video once`, () => {
        const h = loadContent();
        h.fullscreen();
        const video = h.video({ duration: 180, readyState: 3 });
        h.extension.bindPlayerEvents(video);
        h.extension.bindPlayerEvents(video);
        video.dispatchEvent(new h.Event(event));
        const timer = [...h.timers.keys()][0];
        video.dispatchEvent(new h.Event(event));
        assert.equal(h.extension.state.started, true);
        assert.equal(h.extension.state.currentVideoSrc, 'video:test');
        assert.deepEqual([...h.timers.keys()], [timer]);
        assert.equal(video.listeners.get(event).size, 1);
    });
}

test('video discovery binds an existing video without an observer', () => {
    const h = loadContent();
    const video = h.mount('video', h.video());
    h.extension.bindCurrentOrFutureVideo();
    assert.equal(h.extension.state.activePlayer, video);
    assert.equal(h.observers.length, 0);
    assert.equal(video.listeners.get('timeupdate').size, 1);
});

for (const nested of [false, true]) {
    test(`video discovery observes a future ${nested ? 'nested' : 'direct'} video`, () => {
        const h = loadContent({ debug: true });
        h.extension.bindCurrentOrFutureVideo();
        const oldObserver = h.observers[0];
        h.extension.bindCurrentOrFutureVideo();
        assert.equal(oldObserver.disconnected, true);
        const observer = h.observers[1];
        const video = h.video();
        const node = nested ? new h.HTMLElement() : video;
        if (nested) node.append(video);
        observer.notify([{ type: 'childList', addedNodes: [{ nodeType: 3 }, node] }]);
        assert.equal(h.extension.state.activePlayer, video);
        assert.equal(observer.disconnected, true);
        assert.equal(video.listeners.get('play').size, 1);
        assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
    });
}

test('entering fullscreen can start playback and listeners are bound once', () => {
    const h = loadContent();
    h.mount('video', h.video());
    h.extension.bindFullscreenChange();
    h.extension.bindFullscreenChange();
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    assert.equal(h.extension.state.started, false);
    h.fullscreen();
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    assert.equal(h.extension.state.started, true);
    assert.equal(h.document.listeners.get('fullscreenchange').size, 1);
});

test('fullscreen changes without a video are informational', () => {
    const h = loadContent({ debug: true });
    h.extension.bindFullscreenChange();
    h.fullscreen();
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    assert.equal(h.extension.state.started, false);
    assert.equal(h.timers.size, 0);
    assert.ok(h.logs.some(({ level, args }) => level === 'log'
        && args[1] === 'fullscreenchange ignored because no video was found'));
    assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
});

test('cancel controls remain usable after leaving fullscreen', async () => {
    const h = loadContent();
    const video = h.video({ currentTime: 45 });
    h.extension.bindPlayerEvents(video);
    h.extension.bindFullscreenChange();
    h.extension.setSegments([{ start: 30, end: 60 }]);
    h.fullscreen();
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    h.document.fullscreenElement = null;
    h.document.dispatchEvent(new h.Event('fullscreenchange'));
    video.dispatchEvent(new h.Event('timeupdate'));
    h.extension.button.click();
    await h.advance(5000);
    assert.equal(video.currentTime, 45);
});

test('source changes within the same watch video preserve the run and segments', () => {
    const h = loadContent();
    h.fullscreen();
    const video = h.video({ currentTime: 45 });
    h.extension.bindPlayerEvents(video);
    video.dispatchEvent(new h.Event('play'));
    h.extension.setSegments([{ start: 30, end: 60 }]);
    h.extension.updateSkipButton(video);
    const button = h.extension.button;
    button.click();
    const timers = [...h.timers.keys()];

    // Two ad breaks, including source clearing and a new content blob URL.
    for (const src of ['video:ad-1', '', 'video:content-2', 'video:ad-2', 'video:content-3']) {
        video.currentSrc = src;
        video.dispatchEvent(new h.Event('emptied'));
        video.dispatchEvent(new h.Event('loadedmetadata'));
        video.dispatchEvent(new h.Event('play'));
        assert.equal(h.extension.state.runId, 0);
        assert.equal(h.extension.state.started, true);
        assert.equal(h.extension.state.segments.length, 1);
        assert.equal(h.extension.button, button);
        assert.equal(button.style.display, 'none', 'cancellation is remembered');
        assert.deepEqual([...h.timers.keys()], timers, 'no second chat flow is scheduled');
    }
});

test('a different watch video cancels old work even when its media source is unchanged', () => {
    const h = loadContent({ debug: true, logToFile: true });
    h.fullscreen();
    const video = h.video({ currentTime: 45 });
    h.extension.bindPlayerEvents(video);
    video.dispatchEvent(new h.Event('play'));
    h.extension.setSegments([{ start: 30, end: 60 }]);
    h.extension.updateSkipButton(video);
    const button = h.extension.button;
    h.window.location.href = 'https://www.youtube.com/watch?v=next';
    video.dispatchEvent(new h.Event('emptied'));
    assert.equal(h.extension.state.runId, 1);
    assert.equal(h.extension.state.started, false);
    assert.equal(h.extension.state.segments.length, 0);
    assert.equal(button.isConnected, false);
    assert.equal(h.timers.size, 0);
    const reset = h.deliveries.find(({ entry }) =>
        entry.message === 'watch video changed; resetting').entry;
    assert.equal(reset.level, 'info');
    assert.equal(reset.details.previousVideoId, 'test');
    assert.equal(reset.details.nextVideoId, 'next');
    assert.equal(h.logs.some(({ level }) => level === 'warn' || level === 'error'), false);
});

test('YouTube navigation clears pending work and binds the next video', async () => {
    const h = loadContent();
    h.fullscreen();
    const video = h.mount('video', h.video({ currentTime: 45 }));
    h.extension.start(video);
    h.extension.setSegments([{ start: 30, end: 60 }]);
    h.extension.updateSkipButton(video);
    h.setChat([]);
    await h.extension.watchForAnswer(0);
    h.extension.scheduleChatClose(0, 'test');
    const button = h.extension.button;
    const next = h.mount('video', h.video({ currentSrc: 'video:next' }));
    h.extension.bindNavigationEvents();
    h.extension.bindNavigationEvents();
    h.window.location.href = 'https://www.youtube.com/watch?v=next';
    h.window.dispatchEvent(new h.Event('yt-navigate-finish'));
    assert.equal(h.extension.state.runId, 1);
    assert.equal(h.extension.state.started, false);
    assert.equal(h.extension.state.segments.length, 0);
    assert.equal(h.extension.state.activePlayer, next);
    assert.equal(button.isConnected, false);
    assert.equal(h.timers.size, 0);
    assert.ok(h.observers.every(observer => observer.disconnected));
    assert.equal(h.window.listeners.get('yt-navigate-finish').size, 1);
});

test('navigation events for the same video preserve pending chat work', () => {
    const h = loadContent();
    h.fullscreen();
    const video = h.mount('video', h.video());
    h.extension.bindPlayerEvents(video);
    video.dispatchEvent(new h.Event('play'));
    h.extension.bindNavigationEvents();
    const timers = [...h.timers.keys()];
    h.window.location.href += '&t=120&list=playlist';
    h.window.dispatchEvent(new h.Event('yt-navigate-finish'));
    assert.equal(h.extension.state.runId, 0);
    assert.equal(h.extension.state.started, true);
    assert.deepEqual([...h.timers.keys()], timers);
});

test('initialization loads settings and installs all lifecycle listeners', async () => {
    const h = loadContent({ storedSettings: { chatOpenDelay: 2500 } });
    const video = h.mount('video', h.video());
    await h.extension.init();
    assert.equal(h.extension.settings.chatOpenDelay, 2500);
    assert.equal(h.extension.state.activePlayer, video);
    for (const type of ['keydown', 'fullscreenchange']) assert.equal(h.document.listeners.get(type).size, 1);
    for (const type of ['error', 'unhandledrejection', 'yt-navigate-finish']) assert.equal(h.window.listeners.get(type).size, 1);
});
