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

const translate = { withTranslation: () => component => component };
const t = key => key;
const noop = () => {};
const ThemeContext = React.createContext('light');

async function load(relativePath, mocks = {}, globals = {}) {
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
        console,
        ...globals
    }, { filename });
    return module.exports;
}

async function loadDesigner() {
    const mocks = {
        'react-i18next': translate,
        '@leosac/cardrendering': { CardHelper: { getLayoutSizes: () => [{ value: 'cr80' }] } },
        '../ThemeContext': ThemeContext,
        '../../css/jsCardRendering.css': {},
        './CardSide': () => null,
        './PrintCard': () => null,
        './CardPreview3D': () => null,
        './History': () => null,
        './NavDivider': () => null,
        './PresetShapesMenu': () => null,
        './DesignerModal': ({ show, children }) => show ? React.createElement('div', { className: 'remove-back-modal' }, children) : null,
        '@fortawesome/react-fontawesome': { FontAwesomeIcon: () => null }
    };
    for (const name of ['card', 'grid', 'onEvent', 'history', 'print', 'preview', 'polygon', 'download', 'xml', 'json']) {
        mocks['../edit/' + name] = new Proxy({}, { get: (_, key) => key === '__esModule' ? false : noop });
    }
    mocks['../edit/guides'] = await load('src/lib/edit/guides.js');
    return (await load('src/lib/components/CardDesigner.js', mocks)).default;
}

test('light is the default, dark is scoped, and changing themes preserves editor state', async () => {
    const CardDesigner = await loadDesigner();
    const editor = new CardDesigner({ ...CardDesigner.defaultProps, t });
    editor.state.name = 'Keep this template';
    const view = render(editor.render());
    const root = view.container.querySelector('.cardeditor-theme');
    assert.equal(root.dataset.bsTheme, 'light');
    assert.equal(root.querySelectorAll('.navbar.bg-light').length, 2);

    const state = editor.state;
    editor.props = { ...editor.props, theme: 'dark' };
    view.rerender(editor.render());
    assert.equal(root.dataset.bsTheme, 'dark');
    assert.equal(root.querySelectorAll('.navbar.bg-dark').length, 2);
    assert.equal(root.querySelector('input[type="text"]').value, 'Keep this template');
    assert.equal(editor.state, state);
    assert.equal(document.documentElement.hasAttribute('data-bs-theme'), false);
    assert.equal(document.body.hasAttribute('data-bs-theme'), false);

    const lightEditor = new CardDesigner({ ...CardDesigner.defaultProps, t });
    const lightView = render(lightEditor.render());
    assert.equal(lightView.container.firstChild.dataset.bsTheme, 'light');
    assert.equal(root.dataset.bsTheme, 'dark');

    editor.props = { ...editor.props, theme: 'light' };
    view.rerender(editor.render());
    assert.equal(root.dataset.bsTheme, 'light');
});

test('the back side is added and removed from the side tabs', async () => {
    const CardDesigner = await loadDesigner();
    const editor = new CardDesigner({ ...CardDesigner.defaultProps, t, allowBackSide: true });
    const view = render(editor.render());
    // Synchronous setState for this unmounted instance
    editor.setState = (update, callback) => {
        Object.assign(editor.state, update);
        view.rerender(editor.render());
        if (callback) {
            callback();
        }
    };
    const back = { fields: [] };
    editor.sides.back = {
        graphics: { stage: {}, card: {} },
        getTemplate: () => ({ background: {}, fields: back.fields }),
        createCardStage: async () => {}
    };
    editor.refreshSide = async () => {};
    editor.animate = noop;
    let snapshots = 0;
    editor.saveCurrentSnapshot = () => snapshots++;
    const backTab = () => view.container.querySelector('[data-rr-ui-event-key="back"]');
    const addTab = () => view.container.querySelector('[data-rr-ui-event-key="add_back"]');

    assert.equal(view.container.textContent.includes('properties.front_back'), false);
    assert.ok(backTab().classList.contains('d-none'));
    assert.ok(addTab());

    fireEvent.click(addTab());
    assert.equal(editor.state.hasBack, true);
    assert.equal(editor.state.activeSide, 'back');
    assert.equal(backTab().classList.contains('d-none'), false);
    assert.equal(addTab(), null);

    // A back side with content asks for confirmation
    back.fields = [{ type: 'label' }];
    fireEvent.click(view.container.querySelector('#remove_back_side'));
    assert.equal(editor.state.hasBack, true);
    assert.ok(view.container.querySelector('.remove-back-modal'));
    editor.confirmRemoveBackSide();
    assert.equal(editor.state.hasBack, false);
    assert.equal(editor.state.activeSide, 'front');
    assert.equal(snapshots, 1);
    assert.equal(view.container.querySelector('.remove-back-modal'), null);

    // An empty back side is removed directly
    back.fields = [];
    fireEvent.click(addTab());
    fireEvent.click(view.container.querySelector('#remove_back_side'));
    assert.equal(editor.state.hasBack, false);
    assert.equal(editor.state.activeSide, 'front');
    assert.ok(backTab().classList.contains('d-none'));
});

test('layout guides are saved in the template layout and redrawn on both sides', async () => {
    const CardDesigner = await loadDesigner();
    const editor = new CardDesigner({ ...CardDesigner.defaultProps, t, allowBackSide: true });
    editor.setState = (update, callback) => {
        Object.assign(editor.state, update);
        if (callback) {
            callback();
        }
    };
    const stages = [];
    for (const side of ['front', 'back']) {
        editor.sides[side] = {
            getTemplate: () => ({ background: {}, fields: [] }),
            createCardStage: async layout => { stages.push([side, JSON.stringify(layout.assets)]); },
            animate: noop
        };
    }
    editor.state.hasBack = true;

    editor.toggleLayoutGuide('safetyarea');
    editor.toggleLayoutGuide('contactchip');
    // Objects of the designer come from another realm
    const guides = '{"safetyarea":true,"contactchip":true}';
    assert.equal(JSON.stringify(editor.state.layout.assets), guides);
    assert.deepEqual(stages.slice(-2), [['front', guides], ['back', guides]]);
    assert.equal(editor.state.layout.size, 'cr80');

    // Hidden guides are not saved
    editor.toggleLayoutGuide('safetyarea');
    editor.toggleLayoutGuide('contactchip');
    assert.equal(JSON.stringify(editor.state.layout).includes('assets'), false);
    // The layout guides are not in the layout panel anymore
    assert.equal(render(editor.render()).container.textContent.includes('guide'), false);
});

test('the slot punch excludes the chip and the magnetic stripes, and a single stripe is shown', async () => {
    const { setLayoutGuide, canToggleLayoutGuide } = await load('src/lib/edit/guides.js');
    const json = value => JSON.stringify(value);
    // Two stripes: the last one shown replaces the other
    let assets = setLayoutGuide({ safetyarea: true, magstripe_5to16: true }, 'magstripe_1to2', true);
    assert.equal(json(assets), '{"safetyarea":true,"magstripe_1to2":true}');
    assert.equal(json(setLayoutGuide(assets, 'magstripe_5to16', true)), '{"safetyarea":true,"magstripe_5to16":true}');
    // Slot punch, chip and stripes
    const slot = { luggagetagslot: true };
    for (const guide of ['contactchip', 'magstripe_5to16', 'magstripe_1to2']) {
        assert.equal(canToggleLayoutGuide(slot, guide), false);
        assert.equal(setLayoutGuide(slot, guide, true), slot);
        assert.equal(canToggleLayoutGuide({ [guide]: true }, 'luggagetagslot'), false);
        assert.equal(json(setLayoutGuide({ [guide]: true }, 'luggagetagslot', true)), json({ [guide]: true }));
    }
    assert.equal(canToggleLayoutGuide(slot, 'safetyarea'), true);
    assert.equal(json(setLayoutGuide(slot, 'safetyarea', true)), '{"luggagetagslot":true,"safetyarea":true}');
    // Conflicting guides of an older template can still be hidden
    const conflicting = { luggagetagslot: true, contactchip: true };
    assert.equal(canToggleLayoutGuide(conflicting, 'contactchip'), true);
    assert.equal(json(setLayoutGuide(conflicting, 'contactchip', false)), '{"luggagetagslot":true}');
    assert.equal(setLayoutGuide({ contactchip: true }, 'contactchip', false), undefined);
});

test('layout guides are shown or hidden from the card menu, which stays open', async () => {
    const items = [];
    const CardSideMenu = (await load('src/lib/components/CardSideMenu.js', {
        'react-i18next': translate,
        '../ThemeContext': ThemeContext,
        '../edit/polygon': { canEditPoints: () => false, startEditPoints: noop },
        '../edit/guides': await load('src/lib/edit/guides.js'),
        '@fortawesome/react-fontawesome': { FontAwesomeIcon: ({ style }) => React.createElement('i', { 'data-visibility': style?.visibility }) },
        'react-contexify': {
            Menu: ({ children }) => React.createElement('div', null, children),
            Item: ({ children, onClick, closeOnClick, disabled }) => {
                items.push(closeOnClick);
                return React.createElement('button', { onClick, disabled }, children);
            },
            Submenu: ({ label, children }) => React.createElement('div', { className: 'submenu' }, label, children),
            Separator: () => null,
            useContextMenu: () => ({ show: noop })
        }
    })).default;
    const toggled = [];
    const menu = (props, assets) => React.createElement(CardSideMenu, {
        t,
        editor: { props, state: { snapshots: { undo: [], redo: [] }, layout: { assets } }, toggleLayoutGuide: guide => toggled.push(guide) },
        cardside: { props: { sideType: 'front' }, renderer: { data: { fields: { selected: [] } } } }
    });
    const view = render(menu({ enabledLayoutGuides: undefined }, { contactchip: true }));
    const submenu = view.container.querySelector('.submenu');
    assert.ok(submenu.textContent.trim().startsWith('menu.layoutguides'));
    const guides = [...submenu.querySelectorAll('[role="menuitemcheckbox"]')];
    assert.deepEqual(guides.map(g => g.textContent.trim()),
        ['menu.guide_safetyarea', 'menu.guide_contactchip', 'menu.guide_magstripe_5to16', 'menu.guide_magstripe_1to2', 'menu.guide_luggagetagslot']);
    assert.deepEqual(guides.map(g => g.getAttribute('aria-checked')), ['false', 'true', 'false', 'false', 'false']);
    assert.deepEqual(guides.map(g => g.querySelector('i').dataset.visibility), ['hidden', 'visible', 'hidden', 'hidden', 'hidden']);
    // Right after the view settings
    const texts = [...view.container.querySelectorAll('button, .submenu')].map(e => e.textContent.trim());
    assert.equal(texts[texts.findIndex(text => text.includes('menu.viewsettings')) + 1].startsWith('menu.layoutguides'), true);
    fireEvent.click(guides[1]);
    fireEvent.click(guides[0]);
    // The slot punch cannot be shown with the chip
    fireEvent.click(guides[4]);
    assert.deepEqual(toggled, ['contactchip', 'safetyarea']);
    assert.equal(items.filter(close => close === false).length >= 5, true);
    view.unmount();

    // Conflicting guides cannot be shown, but a shown guide can always be hidden
    const enabled = assets => {
        const conflicts = render(menu({}, assets));
        const states = [...conflicts.container.querySelectorAll('[role="menuitemcheckbox"]')].map(g => g.closest('button').disabled ? '-' : 'x');
        conflicts.unmount();
        return states.join('');
    };
    assert.equal(enabled({}), 'xxxxx');
    assert.equal(enabled({ luggagetagslot: true }), 'x---x');
    assert.equal(enabled({ magstripe_1to2: true }), 'xxxx-');
    assert.equal(enabled({ contactchip: true, magstripe_5to16: true }), 'xxxx-');
    assert.equal(enabled({ luggagetagslot: true, contactchip: true }), 'xx--x');

    // The application can restrict the guides, or offer none
    const restricted = render(menu({ enabledLayoutGuides: { magstripe_1to2: true } }));
    assert.deepEqual([...restricted.container.querySelectorAll('[role="menuitemcheckbox"]')].map(g => g.textContent.trim()), ['menu.guide_magstripe_1to2']);
    restricted.unmount();
    const none = render(menu({ enabledLayoutGuides: {} }));
    assert.equal(none.container.querySelector('.submenu'), null);
    none.unmount();

    // Every guide is translated
    for (const language of ['en', 'fr']) {
        const { menu: texts } = require(`../src/locales/${language}/translation.json`);
        for (const key of ['layoutguides', ...guides.map(g => g.textContent.trim().substring('menu.'.length))]) {
            assert.ok(texts[key], `${language}: menu.${key}`);
        }
    }
});

test('unsupported themes fail explicitly', async () => {
    const CardDesigner = await loadDesigner();
    const editor = new CardDesigner({ ...CardDesigner.defaultProps, t, theme: 'invalid' });
    assert.throws(() => editor.render(), /theme must be "light" or "dark"/);
});

test('portaled dialogs follow theme updates', async () => {
    const DesignerModal = (await load('src/lib/components/DesignerModal.js', {
        'react-i18next': translate,
        '../ThemeContext': ThemeContext,
        jquery: () => ({ draggable: noop })
    })).default;
    const dialog = theme => React.createElement(ThemeContext.Provider, { value: theme },
        React.createElement(DesignerModal, { t, show: true, title: 'Theme test' }));
    const view = render(dialog('dark'));
    const modal = document.body.querySelector('.modal');
    assert.ok(modal);
    assert.equal(view.container.contains(modal), false);
    assert.equal(modal.dataset.bsTheme, 'dark');
    view.rerender(dialog('light'));
    assert.equal(modal.dataset.bsTheme, 'light');
});

test('both context menu branches receive the selected theme', async () => {
    const CardSideMenu = (await load('src/lib/components/CardSideMenu.js', {
        'react-i18next': translate,
        '../ThemeContext': ThemeContext,
        '../edit/polygon': { canEditPoints: () => false, startEditPoints: noop },
        '../edit/guides': await load('src/lib/edit/guides.js'),
        '@fortawesome/react-fontawesome': { FontAwesomeIcon: () => null },
        'react-contexify': {
            Menu: ({ theme, children }) => React.createElement('div', { 'data-menu-theme': theme }, children),
            Item: ({ children }) => React.createElement('div', null, children),
            Submenu: ({ label, children }) => React.createElement('div', null, label, children),
            Separator: () => null,
            useContextMenu: () => ({ show: noop })
        }
    })).default;
    for (const selected of [[], [{ options: {} }]]) {
        const view = render(React.createElement(ThemeContext.Provider, { value: 'dark' },
            React.createElement(CardSideMenu, {
                t,
                editor: { props: {}, state: { snapshots: { undo: [], redo: [] }, layout: {} } },
                cardside: { props: { sideType: 'front' }, renderer: { data: { fields: { selected } } } }
            })));
        assert.equal(view.container.querySelector('[data-menu-theme]').dataset.menuTheme, 'dark');
        view.unmount();
    }
});

async function loadCardSide(globals = {}) {
    return (await load('src/lib/components/CardSide.js', {
        'react-i18next': translate,
        '@leosac/cardrendering': { CardRenderer: class { constructor() { this.graphics = {}; } } },
        '../edit/onEvent': new Proxy({}, { get: () => noop }),
        '../edit/fields': new Proxy({}, { get: () => noop }),
        '../edit/grid': new Proxy({}, { get: () => noop }),
        '../edit/card': new Proxy({}, { get: () => noop }),
        '../edit/polygon': new Proxy({}, { get: () => noop }),
        './GridSettings': () => null,
        './FieldProperties': () => null,
        './FieldBorderProperties': () => null,
        './Fields': {},
        './ConditionalRendering': () => null,
        './BackgroundProperties': () => null,
        './AddFieldFromList': () => null,
        './CardSideMenu': () => null,
        'react-contexify/ReactContexify.css': {}
    }, globals)).default;
}

test('card sides use UUIDs when available and unique fallback IDs otherwise', async () => {
    const uuid = 'test-uuid';
    const CardSideWithCrypto = await loadCardSide({ crypto: { randomUUID: () => uuid } });
    const side = new CardSideWithCrypto({ editor: { sides: {} }, sideType: 'front' });
    assert.equal(side.id, uuid);
    assert.equal(side.render().props.children[0].props.id, `carddesign_front-${uuid}`);

    for (const crypto of [undefined, null, {}, { randomUUID: null }]) {
        const CardSide = await loadCardSide({ crypto });
        const first = new CardSide({ editor: { sides: {} }, sideType: 'front' });
        const second = new CardSide({ editor: { sides: {} }, sideType: 'front' });
        assert.notEqual(first.id, second.id);
        assert.equal(first.render().props.children[0].props.id, `carddesign_front-${first.id}`);
    }
});

test('the embedding application can replace the field picker', async () => {
    const CardSide = await loadCardSide({ crypto: undefined });
    const MyPicker = () => null;
    const findPicker = props => {
        const side = new CardSide({ editor: { sides: {} }, sideType: 'front', fieldlist: [{ name: 'Badge' }], ...props });
        side.renderer = { graphics: { card: { options: {} } }, data: {} };
        const dialogs = side.render().props.children.at(-1).props.children;
        return dialogs.find(dialog => dialog.props.fieldlist);
    };
    assert.equal(findPicker({ fieldPicker: MyPicker }).type, MyPicker);
    assert.notEqual(findPicker({}).type, MyPicker);
});

test('changing the background preserves card fields', async () => {
    const CardSide = await loadCardSide({ crypto: require('node:crypto').webcrypto });
    const side = new CardSide({ editor: { sides: {} }, sideType: 'front' });
    const fields = [
        { options: { type: 'label', name: 'name' } },
        { options: { type: 'qrcode', name: 'code' } }
    ];
    const card = {
        children: [{ options: {} }, ...fields, { options: { zIndex: 1000 } }],
        options: { background: { color: '#FFFFFF' } },
        removeChildren() {
            this.children = [];
        },
        addChild(child) {
            this.children.push(child);
        }
    };
    let changed = false;
    side.renderer = {
        graphics: { card },
        drawCardBackground: async () => {
            card.removeChildren();
            card.addChild({ options: { zIndex: 1000 } });
        },
        sortByZIndex: () => {},
        handleOnChange: () => { changed = true; }
    };

    await side.updateBackground({ color: '#123456' });

    assert.deepEqual(card.children.filter(child => child.options.type), fields);
    assert.equal(card.options.background.color, '#123456');
    assert.equal(changed, true);
});

test('image editing receives a dark palette and restores its default light palette', async () => {
    let imageTheme;
    const ImageEditor = (await load('src/lib/components/ImageEditor.js', {
        'react-i18next': translate,
        '../ThemeContext': ThemeContext,
        'react-filerobot-image-editor': {
            __esModule: true,
            default: props => { imageTheme = props.theme; return null; },
            TABS: {}
        }
    })).default;
    const imageEditor = theme => React.createElement(ThemeContext.Provider, { value: theme },
        React.createElement(ImageEditor, { t, image: 'data:image/png;base64,test', onChange: noop }));
    const view = render(imageEditor('dark'));
    fireEvent.click(view.getByText('common.edit'));
    assert.equal(imageTheme.palette['bg-primary'], '#212529');
    assert.equal(imageTheme.palette['txt-primary'], '#dee2e6');
    view.rerender(imageEditor('light'));
    assert.equal(imageTheme, undefined);
});

test('the DOM API accepts both data-theme and explicit theme options', async () => {
    const calls = [];
    const { createCardEditor } = await load('src/lib/dom.js', {
        '../pixi-init': {},
        '../i18n': {},
        './index': { CardDesigner: () => null },
        'react-dom/client': { createRoot: () => ({ render: element => calls.push(element.props) }) }
    });
    const container = document.createElement('div');
    createCardEditor(container);
    assert.equal(calls.at(-1).theme, 'light');
    container.dataset.theme = 'dark';
    createCardEditor(container);
    assert.equal(calls.at(-1).theme, 'dark');
    createCardEditor(container, { theme: 'light' });
    assert.equal(calls.at(-1).theme, 'light');
});

test('the 3D preview is opened from an icon at the top right of the card', async () => {
    const CardDesigner = await loadDesigner();
    const editor = new CardDesigner({ ...CardDesigner.defaultProps, t });
    let opened = 0;
    editor.preview3D = () => opened++;
    const view = render(editor.render());
    const button = view.container.querySelector('#front_preview_3d');
    assert.ok(button.closest('.cardside-area'));
    assert.equal(button.getAttribute('type'), 'button');
    assert.equal(button.getAttribute('aria-label'), 'create.preview_3d');
    assert.equal(button.textContent, '');
    assert.equal(view.container.querySelector('.navbar #preview_3d_link'), null);
    fireEvent.click(button);
    assert.equal(opened, 1);
    cleanup();

    const hidden = new CardDesigner({ ...CardDesigner.defaultProps, t, enablePreview3D: false });
    assert.equal(render(hidden.render()).container.querySelector('.cardside-preview3d'), null);
});
