const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { readFile } = require('node:fs/promises');
const { createRequire } = require('node:module');
const path = require('node:path');
const { test, afterEach } = require('node:test');
const React = require('react');
const { JSDOM } = require('jsdom');

const dom = new JSDOM('<!doctype html><html><body></body></html>');
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
// Used to position the submenus
global.Element = dom.window.Element;
const { render, fireEvent, cleanup, waitFor } = require('@testing-library/react');

afterEach(cleanup);

// Load a source file with its relative dependencies, except the mocked ones
async function load(relativePath, mocks = {}, loaded = new Map()) {
    const filename = path.resolve(__dirname, '..', relativePath);
    if (loaded.has(filename)) {
        return loaded.get(filename).exports;
    }
    const module = { exports: {} };
    loaded.set(filename, module);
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
    const dependencies = { ...mocks };
    for (const [, name] of code.matchAll(/require\("(\.[^"]+)"\)/g)) {
        const file = path.resolve(path.dirname(filename), name) + '.js';
        if (!Object.hasOwn(mocks, name) && existsSync(file)) {
            dependencies[name] = await load(path.relative(path.resolve(__dirname, '..'), file), mocks, loaded);
        }
    }
    const localRequire = createRequire(filename);
    new Function('module', 'exports', 'require', code)(module, module.exports,
        name => Object.hasOwn(dependencies, name) ? dependencies[name] : localRequire(name));
    return module.exports;
}

class Graphics {
    constructor() {
        for (const name of ['clear', 'poly', 'rect', 'fill', 'stroke']) {
            this[name] = () => this;
        }
    }
    destroy() { this.destroyed = true; }
}

const Modal = ({ children, onSubmit }) => React.createElement('div', null, children, React.createElement('button', { onClick: onSubmit }, 'ok'));
const mocks = {
    'pixi.js': { Graphics, Container: class { constructor() { this.position = { set() {} }; } on() { return this; } addChild() {} } },
    'jquery': () => ({ blur() {}, width: () => 1920, height: () => 1080 }),
    'react-i18next': { withTranslation: () => component => component },
    '@leosac/cardrendering': {
        CardHelper: { getBarcodes: () => [{ code: 'code128', name: 'Code 128' }], getFontFamilies: () => ['Arial'] },
        getContentVariables: () => []
    },
    '@fortawesome/react-fontawesome': { FontAwesomeIcon: () => null },
    '../DesignerModal': Modal,
    './DesignerModal': Modal,
    '../ColorPicker': () => null,
    '../ImageEditor': ({ onChange }) => React.createElement('button', { onClick: () => onChange('data:new') }, 'picture')
};
const editor = { props: { fieldlist: [{ name: 'Level' }] }, getAllNamedFields: () => [] };

async function dialog(name, props, t = key => key) {
    const submitted = [];
    const Component = (await load(`src/lib/components/${name}.js`, mocks)).default;
    const view = render(React.createElement(Component, { t, show: true, editor, onSubmit: options => submitted.push(options), ...props }));
    const defined = options => JSON.parse(JSON.stringify(options));
    return { view, change: (label, value) => fireEvent.change(view.getByLabelText(label), { target: { value } }),
        submit: () => { fireEvent.click(view.getByText('ok')); return submitted.length ? defined(submitted.pop()) : undefined; }, submitted };
}

test('conditional rules can test any card data', async () => {
    const { view, change, submit } = await dialog('ConditionalRendering', { entries: [{ condition: 'a', targetProperty: '', propertyValue: '#ff0000' }] });
    // A rule shown as changing the color really changes it
    assert.deepEqual(submit(), [{ condition: 'a', targetProperty: 'color', propertyValue: '#ff0000' }]);

    assert.deepEqual([...view.container.querySelectorAll('datalist option')].map(o => o.value), ['Level']);
    change('properties.condition_source', ' %%Level ');
    change('properties.condition_string', '^V');
    fireEvent.click(view.getByLabelText('properties.condition_regex'));
    change('properties.target_property', 'isVisible');
    assert.deepEqual(submit(), [{ source: 'Level', condition: '^V', targetProperty: 'isVisible', propertyValue: 'true', isRegex: true }]);
    change('properties.target_property_value', 'false');
    assert.equal(submit()[0].propertyValue, 'false');
    change('properties.target_property', 'xPosition');
    assert.equal(submit()[0].propertyValue, '');

    fireEvent.click(view.getByText('common.remove'));
    fireEvent.click(view.getByText('properties.addentry'));
    assert.deepEqual(submit(), [{ condition: '', targetProperty: 'color', propertyValue: '' }]);
});

test('optional properties are only saved when used', async () => {
    let d = await dialog('Fields/RectangleProperties', { field: { color: '#000000' } });
    assert.deepEqual(d.submit(), { color: '#000000' });
    d.change('properties.cornerradius', '12');
    assert.equal(d.submit().cornerRadius, 12);
    cleanup();

    d = await dialog('Fields/BarcodeProperties', { field: { value: '1', color: '#000000', fontFamily: 'code128' } });
    assert.deepEqual(d.submit(), { value: '1', color: '#000000', fontFamily: 'code128' });
    fireEvent.click(d.view.getByLabelText('properties.showtext'));
    d.change('properties.textsize', '8');
    assert.deepEqual(d.submit(), { value: '1', color: '#000000', fontFamily: 'code128', showText: true, textSize: 8 });
    cleanup();

    d = await dialog('Fields/LineProperties', { field: { color: '#000000', lineWidth: 2 } });
    d.change('properties.linewidth', '');
    assert.equal(d.submit().lineWidth, 2);
    d.change('properties.linewidth', '5');
    assert.equal(d.submit().lineWidth, 5);
    cleanup();

    d = await dialog('FieldProperties', { field: { x: 1, y: 2, width: 3, height: 4, rotation: 0, zIndex: 0, locked: true } });
    assert.equal('opacity' in d.submit(), false);
    d.change('properties.opacity', '25');
    assert.equal(d.submit().opacity, 0.25);
    d.change('properties.opacity', '');
    assert.equal('opacity' in d.submit(), false);
    assert.equal(d.view.getAllByPlaceholderText('0').filter(input => input.disabled).length, 5);
});

test('pictures are only distorted when asked to', async () => {
    const drawn = [];
    global.Image = class { constructor() { this.width = 400; this.height = 200; } async decode() {} };
    dom.window.HTMLCanvasElement.prototype.getContext = () => ({ drawImage: (...args) => drawn.push(args.slice(1)) });
    dom.window.HTMLCanvasElement.prototype.toDataURL = () => 'data:stretched';
    const field = { value: 'data:old', width: 80, height: 60 };

    let d = await dialog('Fields/PictureProperties', { field });
    const submit = async () => { fireEvent.click(d.view.getByText('ok')); await waitFor(() => assert.ok(d.submitted.length)); return JSON.parse(JSON.stringify(d.submitted.pop())); };
    assert.deepEqual(await submit(), { value: 'data:old', width: 80, height: 60 });
    fireEvent.click(d.view.getByText('picture'));
    assert.deepEqual(await submit(), { value: 'data:stretched', width: 80, height: 60 });
    assert.deepEqual(drawn, [[0, 0, 80, 60]]);
    d.change('properties.fit', 'cover');
    d.change('properties.shape', 'rounded');
    d.change('properties.cornerradius', '5');
    assert.deepEqual(await submit(), { value: 'data:new', width: 80, height: 60, fit: 'cover', shape: 'rounded', cornerRadius: 5 });
});

test('every text exists in both languages', async () => {
    const languages = ['en', 'fr'].map(language => require(`../src/locales/${language}/translation.json`));
    const keys = object => Object.entries(object).flatMap(([key, v]) => typeof v === 'object' ? keys(v).map(k => key + '.' + k) : [key]);
    const used = new Set();
    const t = key => { used.add(key); return key; };
    const field = { color: '#000000', value: '1', shape: 'rounded', showText: true };
    await dialog('ConditionalRendering', { entries: [{ condition: '', targetProperty: 'isVisible', propertyValue: '' }] }, t);
    for (const name of ['FieldProperties', ...['Barcode', 'Line', 'Rectangle', 'Label', 'Picture'].map(type => `Fields/${type}Properties`)]) {
        await dialog(name, { field }, t);
    }
    // Open the submenu to render the names of the shapes
    fireEvent.click((await dialog('PresetShapesMenu', { factorytype: 'cursor', onSelect() {} }, t)).view.getByText('create.preset_shapes'));
    for (const language of languages) {
        const defined = keys(language);
        assert.deepEqual([...used].filter(key => !defined.includes(key)), []);
    }
});

function createRenderer(options) {
    const selected = options.map(o => ({
        options: o, selected: { destroy() {} }, scale: { x: 1, y: 1 },
        addChild() {}, removeChild() {}, toLocal: p => p
    }));
    const calls = [];
    const record = name => async arg => { calls.push([name, arg]); return true; };
    const card = { addChild(child) { child.parent = this; }, removeChild() {}, toLocal: p => p };
    return {
        calls, graphics: { card, stage: {} }, handleOnChange: () => calls.push(['change']),
        data: { grid: { scale: 1, step: 1 }, fields: { selected } },
        features: { fields: {
            createField: record('create'), duplicateField: record('duplicate'), deleteField: record('delete'),
            createSelectedSprite: () => ({ destroy() {} }), cleanHighlights() {}, recreateSelectedField() {},
            unselectField: () => calls.push(['unselect']), selectField: field => calls.push(['select', field])
        } }
    };
}

test('a line is drawn with two clicks, and only its ends are edited', async () => {
    const { onCardClickDown, onSelectedSpriteCreated } = await load('src/lib/edit/onEvent.js', mocks);
    const renderer = createRenderer([]);
    renderer.data.fields.factorytype = 'line';
    await onCardClickDown({ global: { x: 10, y: 50 } }, renderer);
    await onCardClickDown({ global: { x: 10, y: 50 } }, renderer);
    assert.deepEqual(renderer.calls, []);
    await onCardClickDown({ global: { x: 60, y: 20 } }, renderer);
    assert.deepEqual(renderer.calls, [['create', { type: 'line', x: 10, y: 20, width: 50, height: 30, points: [{ x: 0, y: 1 }, { x: 1, y: 0 }] }], ['unselect'], ['select', true]]);

    const editing = createRenderer([renderer.calls[0][1]]);
    editing.data.fields.editpoints = true;
    const handles = [];
    onSelectedSpriteCreated(editing, { addChild: h => handles.push(h) }, 50, 30, { x: 1, y: 1 }, editing.data.fields.selected[0]);
    assert.equal(handles.length, 2);
});

test('new pictures are not distorted', async () => {
    const { onCardClickDown } = await load('src/lib/edit/onEvent.js', mocks);
    const renderer = createRenderer([]);
    renderer.data.fields.factorytype = 'picture';
    await onCardClickDown({ global: { x: 1, y: 2 } }, renderer);
    // The new field alone is selected
    assert.deepEqual(renderer.calls, [['create', { type: 'picture', fit: 'cover' }], ['unselect'], ['select', true]]);

    const cursor = createRenderer([]);
    cursor.data.fields.factorytype = 'cursor';
    await onCardClickDown({ global: { x: 1, y: 2 } }, cursor);
    assert.deepEqual(cursor.calls, [['unselect']]);
});

test('Ctrl+D duplicates the selection instead of adding a bookmark', async () => {
    const { onCardKeyDown } = await load('src/lib/edit/onEvent.js', mocks);
    let prevented = 0;
    const event = repeat => ({ ctrlKey: true, keyCode: 68, originalEvent: { repeat }, preventDefault: () => prevented++ });
    const renderer = createRenderer([{ type: 'label' }]);
    await onCardKeyDown(event(false), renderer);
    await onCardKeyDown(event(true), renderer);
    assert.equal(prevented, 2);
    assert.equal(renderer.calls.length, 1);
    const empty = createRenderer([]);
    await onCardKeyDown(event(false), empty);
    assert.deepEqual(empty.calls, []);
});

test('locked fields have no handle and are not dragged', async () => {
    const { onDragStart, onDragEnd, onSelectedSpriteCreated } = await load('src/lib/edit/onEvent.js', mocks);
    const { toggleLock } = await load('src/lib/edit/fields.js', mocks);
    const { canEditPoints } = await load('src/lib/edit/polygon.js', mocks);
    const renderer = createRenderer([{ type: 'rectangle', locked: true }, { type: 'rectangle' }]);
    const [field, other] = renderer.data.fields.selected;

    toggleLock.call({ renderer });
    assert.deepEqual([field.options.locked, other.options.locked], [true, true]);
    onSelectedSpriteCreated(renderer, { addChild: () => assert.fail() }, 50, 30, { x: 1, y: 1 }, field);
    assert.equal(canEditPoints(field), false);
    const event = { global: { x: 5, y: 5 }, stopPropagation() {} };
    onDragStart(event, {}, renderer, field);
    assert.equal(field.dragging, undefined);

    toggleLock.call({ renderer });
    assert.deepEqual([field.options.locked, other.options.locked], [undefined, undefined]);
    clearTimeout(renderer.data.clicksTimer);
    renderer.data.clicks = 0;
    field.restingAlpha = 0.4;
    onDragStart(event, {}, renderer, field);
    clearTimeout(renderer.data.clicksTimer);
    assert.equal(field.dragging, true);
    onDragEnd(event, renderer);
    assert.equal(field.alpha, 0.4, 'the opacity is restored');
});

function createDesigner(fields) {
    const designer = {
        state: { name: '', layout: { size: 'cr80' }, snapshots: { undo: [], redo: [] } }, props: { t: key => key }, animate() {},
        setState(state) { Object.assign(this.state, state); }, getSides: () => ['front'], sides: {}
    };
    const front = {
        stage: { fields, background: {} },
        data: { grid: { enabled: true, ruler: true }, card: { border: 2 }, designmode: true },
        features: { fields: { unselectField() {} }, grid: { cleanGrid() {} } },
        graphics: { renderer: { canvas: { width: 1, height: 1, toDataURL: () => 'data:' }, render() {} } },
        getTemplate() { return this.stage; },
        createCardStage: async (layout, template) => { front.stage = template; },
        setCardData: async data => front.stage.fields.forEach(f => { f.value = data[f.name]; }),
        createCanvas: () => undefined
    };
    designer.sides.front = front;
    return designer;
}

test('snapshots are not altered by later changes', async () => {
    const { saveCurrentSnapshot, undoTemplate, redoTemplate } = await load('src/lib/edit/history.js', mocks);
    const designer = createDesigner([{ x: 0 }]);
    const save = x => { designer.sides.front.stage.fields[0].x = x; saveCurrentSnapshot.call(designer); };
    const x = () => designer.sides.front.stage.fields[0].x;
    save(0);
    save(10);
    designer.state.snapshots.undo.forEach(s => s.date.setTime(0));
    save(20);
    save(21); // Just after the previous one: merged with it
    assert.equal(designer.state.snapshots.undo.length, 3);

    await undoTemplate.call(designer);
    assert.equal(x(), 10);
    designer.sides.front.stage.fields[0].x = 99;
    await undoTemplate.call(designer);
    assert.equal(x(), 0);
    await redoTemplate.call(designer);
    assert.equal(x(), 10);
    await redoTemplate.call(designer);
    assert.equal(x(), 21);
});

test('cards are printed with their data, without visual helpers, then everything is restored', async () => {
    const { printCardConfirm } = await load('src/lib/edit/print.js', mocks);
    const designer = createDesigner([{ name: 'FirstName', value: '<<FirstName>>' }]);
    const { front } = designer.sides;
    const settings = () => [front.data.grid.enabled, front.data.grid.ruler, front.data.card.border, front.data.designmode, !!designer.loadingSnapshot];
    const printed = [];
    window.open = () => ({
        document: { write() {}, close() {} }, focus() {}, close() {}, navigator: { userAgent: '' },
        print: () => printed.push(front.stage.fields[0].value, settings())
    });
    await printCardConfirm.call(designer, { FirstName: 'Jane' });
    assert.deepEqual(printed, ['Jane', [false, false, 0, false, true]]);
    assert.deepEqual(settings(), [true, true, 2, true, false]);
    assert.equal(front.stage.fields[0].value, '<<FirstName>>');

    // Popup blocked, or failure
    window.open = () => null;
    await printCardConfirm.call(designer, { FirstName: 'Jane' });
    window.open = () => { throw new Error('failure'); };
    await assert.rejects(printCardConfirm.call(designer, { FirstName: 'Jane' }), /failure/);
    assert.deepEqual(settings(), [true, true, 2, true, false]);
    assert.equal(front.stage.fields[0].value, '<<FirstName>>');
});

test('padding, required and border position are only saved when used', async () => {
    const field = { type: 'label', x: 1, y: 2, width: 3, height: 4, rotation: 0, zIndex: 0 };
    let d = await dialog('FieldProperties', { field });
    let options = d.submit();
    assert.equal('padding' in options, false);
    assert.equal('required' in options, false);
    d.change('properties.padding', '6');
    fireEvent.click(d.view.getByLabelText('properties.required'));
    options = d.submit();
    assert.equal(options.padding, 6);
    assert.equal(options.required, true);
    // Each side
    fireEvent.click(d.view.getByLabelText('properties.padding_sides'));
    d.change('properties.padding_left', '10');
    assert.deepEqual(d.submit().padding, { top: 6, right: 6, bottom: 6, left: 10 });
    d.change('properties.padding_left', '6');
    assert.equal(d.submit().padding, 6);
    cleanup();

    // Shapes have neither content to pad nor value
    d = await dialog('FieldProperties', { field: { ...field, type: 'rectangle' } });
    assert.equal(d.view.queryByLabelText('properties.padding'), null);
    assert.equal(d.view.queryByLabelText('properties.required'), null);
    cleanup();

    d = await dialog('FieldBorderProperties', { border: { width: 2, color: '#000000' } });
    assert.deepEqual(d.submit(), { width: 2, color: '#000000' });
    d.change('properties.borderposition', 'outside');
    assert.deepEqual(d.submit(), { width: 2, color: '#000000', position: 'outside' });
});

test('a card which would not be printed as expected is only printed once confirmed', async () => {
    const { printTemplate, getReportIssues } = await load('src/lib/edit/print.js', mocks);
    const designer = createDesigner([{ name: 'LastName', value: '' }]);
    const report = { overflow: [{ name: 'LastName', type: 'label', index: 0, value: 'Dupont-Durand', printed: 'Dupont' }],
        missing: [{ type: 'picture', index: 1 }], errors: [{ name: 'Code', type: 'barcode', index: 2, error: 'bad' }] };
    designer.sides.front.setCardData = async () => report;
    assert.deepEqual(getReportIssues.call(designer, [report, undefined]), ['print.overflow', 'print.missing', 'print.error']);

    let printed = 0;
    window.open = () => ({ document: { write() {}, close() {} }, focus() {}, close() {}, navigator: { userAgent: '' }, print: () => ++printed });
    const asked = [];
    window.confirm = message => { asked.push(message); return false; };
    await printTemplate.call(designer, { LastName: 'Dupont-Durand' });
    assert.deepEqual([asked.length, printed], [1, 0]);
    window.confirm = () => true;
    await printTemplate.call(designer, { LastName: 'Dupont-Durand' });
    assert.equal(printed, 1);

    // A valid card is printed without question
    designer.sides.front.setCardData = async () => ({ overflow: [], missing: [], errors: [] });
    window.confirm = () => { throw new Error('not expected'); };
    await printTemplate.call(designer, { LastName: 'Li' });
    assert.equal(printed, 2);
    delete window.confirm;
});

// Whether segments [a, b] and [c, d] cross
function crossing(a, b, c, d) {
    const side = (p, q, r) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

test('predefined shapes are simple polygons filling their box', async () => {
    const { PRESET_SHAPES, getPresetShape, getPresetFactoryShape, presetFactory } = await load('src/lib/edit/presets.js', mocks);
    assert.equal(PRESET_SHAPES.length, 24);
    for (const name of PRESET_SHAPES) {
        const { type, width, height, points } = getPresetShape(name);
        assert.equal(type, 'polygon');
        assert.equal(Math.max(width, height), 75, name);
        assert.ok(Math.min(width, height) > 20, name);
        assert.ok(points.length >= 3, name);
        for (const axis of ['x', 'y']) {
            const values = points.map(p => p[axis]);
            assert.equal(Math.min(...values), 0, name);
            assert.equal(Math.max(...values), 1, name);
        }
        // No edge crosses another one
        const edges = points.map((p, i) => [p, points[(i + 1) % points.length]]);
        edges.forEach(([a, b], i) => edges.slice(i + 2).forEach(([c, d], j) => {
            if (i !== 0 || j + i + 2 !== edges.length - 1) {
                assert.equal(crossing(a, b, c, d), false, `${name}: edges ${i} and ${i + 2 + j} cross`);
            }
        }));
        assert.deepEqual(getPresetFactoryShape(presetFactory(name)), getPresetShape(name));
    }
    assert.equal(getPresetShape('unknown'), undefined);
    assert.equal(getPresetShape('toString'), undefined);
    assert.equal(getPresetFactoryShape('polygon'), undefined);
    assert.equal(getPresetFactoryShape(undefined), undefined);
});

test('a predefined shape is chosen in the shapes submenu and created where the card is clicked', async () => {
    const selected = [];
    const names = { 'create.preset_heart': 'Cœur', 'create.preset_arrow_left': 'Flèche gauche', 'create.preset_arrow_up': 'Flèche haut' };
    const { view } = await dialog('PresetShapesMenu', { id: 'menu', factorytype: 'cursor', onSelect: factorytype => selected.push(factorytype) },
        key => names[key] ?? key);
    const tiles = () => [...view.container.querySelectorAll('.dropdown-menu .dropdown-item')].map(tile => tile.getAttribute('aria-label'));
    fireEvent.click(view.getByText('create.preset_shapes'));
    // All the shapes are displayed as tiles, the name of the pointed one below them
    assert.equal(tiles().length, 24);
    fireEvent.mouseEnter(view.getByLabelText('Cœur'));
    assert.ok(view.getByText('Cœur', { selector: '[aria-live]' }));
    fireEvent.click(view.getByLabelText('Cœur'));
    assert.deepEqual(selected, ['preset:heart']);

    // Search ignoring case and accents
    fireEvent.click(view.getByText('create.preset_shapes'));
    const search = view.getByLabelText('create.preset_search');
    fireEvent.change(search, { target: { value: ' fleche ' } });
    assert.deepEqual(tiles(), ['Flèche gauche', 'Flèche haut']);
    // The editor shortcuts do not apply while typing, and Enter creates the first shape found
    const keys = [];
    const listener = event => keys.push(event.key);
    document.addEventListener('keyup', listener);
    try {
        fireEvent.keyUp(search, { key: 'Delete' });
        fireEvent.keyUp(search, { key: 'Escape' });
    } finally {
        document.removeEventListener('keyup', listener);
    }
    assert.deepEqual(keys, ['Escape']);
    fireEvent.keyDown(search, { key: 'Enter' });
    assert.deepEqual(selected, ['preset:heart', 'preset:arrow_left']);
    fireEvent.click(view.getByText('create.preset_shapes'));
    fireEvent.change(view.getByLabelText('create.preset_search'), { target: { value: 'zzz' } });
    assert.deepEqual(tiles(), []);
    assert.ok(view.getByText('create.preset_none'));
    fireEvent.keyDown(view.getByLabelText('create.preset_search'), { key: 'Enter' });
    assert.equal(selected.length, 2);
    cleanup();

    const active = await dialog('PresetShapesMenu', { id: 'menu', factorytype: 'preset:tree', onSelect() {} });
    assert.ok(active.view.container.querySelector('#menu').classList.contains('active'));
    fireEvent.click(active.view.getByText('create.preset_shapes'));
    assert.ok(active.view.getByLabelText('create.preset_tree').classList.contains('active'));
    assert.equal(active.view.getByLabelText('create.preset_heart').classList.contains('active'), false);
    // The current shape is named below the tiles
    assert.ok(active.view.getByText('create.preset_tree', { selector: '[aria-live]' }));

    const { onCardClickDown } = await load('src/lib/edit/onEvent.js', mocks);
    const { getPresetShape } = await load('src/lib/edit/presets.js', mocks);
    const renderer = createRenderer([]);
    renderer.data.fields.factorytype = 'preset:heart';
    await onCardClickDown({ global: { x: 12, y: 34 } }, renderer);
    assert.deepEqual(renderer.calls, [['create', getPresetShape('heart')], ['unselect'], ['select', true]]);
});
