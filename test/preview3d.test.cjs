const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test, afterEach } = require('node:test');
const vm = require('node:vm');
const React = require('react');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.navigator = dom.window.navigator;
global.HTMLElement = dom.window.HTMLElement;
global.getComputedStyle = dom.window.getComputedStyle;
const { render, fireEvent, cleanup } = require('@testing-library/react');

afterEach(cleanup);

const CR80 = { width: 85.6, height: 53.98, orientation: 'landscape' };
const CR80_PORTRAIT = { width: 53.98, height: 85.6, orientation: 'portrait' };

async function load(relativePath, mocks = {}) {
    const filename = path.resolve(__dirname, '..', relativePath);
    const { transformAsync } = await import('@babel/core');
    const { code } = await transformAsync(await readFile(filename, 'utf8'), {
        filename,
        babelrc: false,
        configFile: false,
        presets: [
            ['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }],
            ['@babel/preset-react', { runtime: 'automatic' }]
        ]
    });
    const localRequire = createRequire(filename);
    const module = { exports: {} };
    vm.runInNewContext(code, {
        module,
        exports: module.exports,
        require: name => Object.hasOwn(mocks, name) ? mocks[name] : localRequire(name),
        document,
        console
    }, { filename });
    return module.exports;
}

async function loadPreview() {
    const guides = await load('src/lib/edit/guides.js');
    const mocks = {
        'react-i18next': { withTranslation: () => component => component },
        './DesignerModal': ({ show, children }) => show ? React.createElement('div', { className: 'modal-mock' }, children) : null,
        '../edit/guides': guides
    };
    return (await load('src/lib/components/CardPreview3D.js', mocks)).default;
}

function renderPreview(CardPreview3D, props) {
    return render(React.createElement(CardPreview3D, { t: key => key, show: true, card: CR80, onClose: () => {}, ...props }));
}

// Objects of the loaded modules come from another realm
const plain = value => JSON.parse(JSON.stringify(value));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('the chip is on the front, the magnetic stripe on the back, the slot on both sides', async () => {
    const { getPhysicalGuides } = await load('src/lib/edit/guides.js');
    const assets = { contactchip: true, magstripe_1to2: true, safetyarea: true };

    const front = getPhysicalGuides(assets, CR80, 'front');
    near(front.chip.x, 9.05);
    near(front.chip.y, 18.03);
    near(front.chip.width, 12.02);
    near(front.chip.height, 11.72);
    assert.equal(front.contacts.length, 8);
    assert.equal(front.magstripe, undefined);
    // The safety area is not part of the card
    assert.deepEqual(plain(Object.keys(front).sort()), ['chip', 'contacts']);

    const back = getPhysicalGuides(assets, CR80, 'back');
    assert.equal(back.chip, undefined);
    assert.deepEqual(plain(back.magstripe), { x: 0, y: 5.66, width: 85.6, height: 12.7 });
    assert.equal(getPhysicalGuides({ magstripe_5to16: true }, CR80, 'back').magstripe.height, 7.94);

    const slot = { x: (85.6 - 14.3) / 2, y: 3.5, width: 14.3, height: 3.2 };
    assert.deepEqual(plain(getPhysicalGuides({ luggagetagslot: true }, CR80, 'front').slot), slot);
    assert.deepEqual(plain(getPhysicalGuides({ luggagetagslot: true }, CR80, 'back').slot), slot);
    assert.deepEqual(plain(getPhysicalGuides(undefined, CR80, 'front')), {});
});

test('the guides turn with a portrait card, as the renderer draws them', async () => {
    const { getPhysicalGuides } = await load('src/lib/edit/guides.js');
    const front = getPhysicalGuides({ contactchip: true }, CR80_PORTRAIT, 'front');
    near(front.chip.x, 53.98 - 18.03 - 11.72);
    near(front.chip.y, 9.05);
    near(front.chip.width, 11.72);
    near(front.chip.height, 12.02);

    const back = getPhysicalGuides({ magstripe_1to2: true }, CR80_PORTRAIT, 'back');
    assert.deepEqual(plain(back.magstripe), { x: 5.66, y: 0, width: 12.7, height: 85.6 });

    const slot = getPhysicalGuides({ luggagetagslot: true }, CR80_PORTRAIT, 'front').slot;
    near(slot.x, (53.98 - 14.3) / 2);
    assert.equal(slot.y, 3.5);
});

test('both sides are shown with their images, a missing back is blank', async () => {
    const CardPreview3D = await loadPreview();
    let view = renderPreview(CardPreview3D, { front: { image: 'data:front' }, back: { image: 'data:back' } });
    assert.equal(view.container.querySelector('.cardpreview3d-front img').getAttribute('src'), 'data:front');
    assert.equal(view.container.querySelector('.cardpreview3d-back img').getAttribute('src'), 'data:back');
    // The card keeps the CR-80 proportions
    const front = view.container.querySelector('.cardpreview3d-front');
    assert.equal(front.style.width, '340px');
    assert.equal(front.style.height, Math.round(53.98 * 340 / 85.6) + 'px');
    cleanup();

    view = renderPreview(CardPreview3D, { front: { image: 'data:front' } });
    assert.ok(view.container.querySelector('.cardpreview3d-back'));
    assert.equal(view.container.querySelector('.cardpreview3d-back img'), null);
});

test('the guides are drawn as parts of the card', async () => {
    const CardPreview3D = await loadPreview();
    let view = renderPreview(CardPreview3D, { front: { image: 'data:front' }, assets: { contactchip: true, magstripe_1to2: true } });
    assert.ok(view.container.querySelector('.cardpreview3d-front .cardpreview3d-chip'));
    assert.equal(view.container.querySelectorAll('.cardpreview3d-front .cardpreview3d-contact').length, 8);
    assert.equal(view.container.querySelector('.cardpreview3d-back .cardpreview3d-chip'), null);
    assert.ok(view.container.querySelector('.cardpreview3d-back .cardpreview3d-magstripe'));
    assert.equal(view.container.querySelector('.cardpreview3d-front').style.maskImage ?? '', '');
    cleanup();

    // The slot punch is cut out of both faces and of the edge
    view = renderPreview(CardPreview3D, { assets: { luggagetagslot: true } });
    const masked = [...view.container.querySelectorAll('.cardpreview3d-face, .cardpreview3d-edge')];
    assert.ok(masked.length > 2);
    masked.forEach(element => assert.match(element.getAttribute('style'), /mask-image: url\("data:image\/svg\+xml/));
});

test('flip turns the card over and reset brings back the front', async () => {
    const CardPreview3D = await loadPreview();
    const view = renderPreview(CardPreview3D, { front: { image: 'data:front' } });
    const card = view.container.querySelector('.cardpreview3d-card');
    assert.match(card.style.transform, /rotateY\(-20deg\)/);

    fireEvent.click(view.container.querySelector('.cardpreview3d-flip'));
    assert.match(card.style.transform, /rotateY\(160deg\)/);
    assert.ok(card.classList.contains('cardpreview3d-animated'));

    fireEvent.click(view.container.querySelector('.cardpreview3d-reset'));
    assert.match(card.style.transform, /scale\(1\) rotateX\(0deg\) rotateY\(0deg\)/);

    // Dragging turns the card around both axes
    const area = view.container.querySelector('.cardpreview3d-view');
    fireEvent.pointerDown(area, { clientX: 100, clientY: 100, button: 0 });
    fireEvent.pointerMove(area, { clientX: 140, clientY: 80 });
    fireEvent.pointerUp(area);
    assert.match(card.style.transform, /rotateX\(10deg\) rotateY\(20deg\)/);
    assert.equal(card.classList.contains('cardpreview3d-animated'), false);
});

test('the preview goes fullscreen, the card grows with the screen', async () => {
    const CardPreview3D = await loadPreview();
    // Without the Fullscreen API, there is no button
    let view = renderPreview(CardPreview3D, { front: { image: 'data:front' } });
    assert.equal(view.container.querySelector('.cardpreview3d-togglefullscreen'), null);
    cleanup();

    let fullscreenElement = null;
    const descriptors = {
        fullscreenEnabled: { configurable: true, get: () => true },
        fullscreenElement: { configurable: true, get: () => fullscreenElement },
        exitFullscreen: { configurable: true, value: async () => { fullscreenElement = null; document.dispatchEvent(new window.Event('fullscreenchange')); } }
    };
    Object.defineProperties(document, descriptors);
    const proto = window.HTMLElement.prototype;
    Object.defineProperty(proto, 'requestFullscreen', { configurable: true, value: async function () { fullscreenElement = this; document.dispatchEvent(new window.Event('fullscreenchange')); } });
    Object.defineProperty(proto, 'clientWidth', { configurable: true, get: () => 1440 });
    Object.defineProperty(proto, 'clientHeight', { configurable: true, get: () => 800 });
    try {
        view = renderPreview(CardPreview3D, { front: { image: 'data:front' } });
        const button = view.container.querySelector('.cardpreview3d-togglefullscreen');
        assert.equal(button.textContent, 'create.fullscreen');
        const front = view.container.querySelector('.cardpreview3d-front');
        assert.equal(front.style.width, '340px');

        fireEvent.click(button);
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(fullscreenElement, view.container.querySelector('.cardpreview3d-stage'));
        assert.ok(fullscreenElement.classList.contains('cardpreview3d-fullscreen'));
        assert.equal(button.textContent, 'create.exit_fullscreen');
        // 800 / 320 = 2.5 times the default view
        assert.equal(front.style.width, '850px');
        assert.equal(view.container.querySelector('.cardpreview3d-view').style.height, '');

        fireEvent.click(button);
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(fullscreenElement, null);
        assert.equal(front.style.width, '340px');

        // Closing the preview leaves the fullscreen
        fireEvent.click(button);
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.ok(fullscreenElement);
        view.unmount();
        await new Promise(resolve => setTimeout(resolve, 0));
        assert.equal(fullscreenElement, null);
    } finally {
        for (const name of Object.keys(descriptors)) {
            delete document[name];
        }
        delete proto.requestFullscreen;
        delete proto.clientWidth;
        delete proto.clientHeight;
    }
});
