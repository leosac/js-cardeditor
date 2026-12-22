const assert = require('node:assert/strict');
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
const { render, fireEvent, cleanup } = require('@testing-library/react');

afterEach(cleanup);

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
    new Function('module', 'exports', 'require', code)(module, module.exports,
        name => Object.hasOwn(mocks, name) ? mocks[name] : localRequire(name));
    return module.exports;
}

const list = [{ name: 'LastName' }, { name: 'Photo', type: 'picture' }];

async function renderPicker(onSubmit) {
    const Picker = (await load('src/lib/components/AddFieldFromList.js', {
        'react-i18next': { withTranslation: () => component => component },
        './DesignerModal': ({ children, onSubmit }) => React.createElement('div', null, children,
            React.createElement('button', { onClick: onSubmit }, 'ok'))
    })).default;
    return render(React.createElement(Picker, { t: key => key, show: true, fieldlist: list, onSubmit }));
}

test('the picker submits the first field when the selection is left untouched', async () => {
    const submitted = [];
    const view = await renderPicker(field => submitted.push(field));
    fireEvent.click(view.getByText('ok'));
    assert.deepEqual(submitted, [list[0]]);
});

test('the picker submits the selected field', async () => {
    const submitted = [];
    const view = await renderPicker(field => submitted.push(field));
    fireEvent.change(view.container.querySelector('select'), { target: { value: '1' } });
    fireEvent.click(view.getByText('ok'));
    assert.deepEqual(submitted, [list[1]]);
});

test('picked and pasted fields are added at the clicked position', async () => {
    const { addFieldFromList, addFieldFromListConfirm, pasteFieldAtMouse } = await load('src/lib/edit/fields.js');
    const created = [];
    const pasted = [];
    const selected = [];
    const side = {
        state: {},
        setState(state) { Object.assign(this.state, state); },
        renderer: {
            data: { grid: { scale: 2 } },
            graphics: { card: { x: 50, y: 50 } },
            features: {
                fields: {
                    getMousePos: () => ({ x: 300, y: 200 }),
                    pasteField: async (x, y) => pasted.push({ x, y }),
                    createField: async (options, position) => { created.push({ options, position }); return { options }; },
                    unselectField() { selected.length = 0; },
                    selectField(field) { selected.push(field); }
                }
            }
        }
    };
    addFieldFromList.call(side, {}, { current: {} });
    assert.equal(side.state.show_addfieldfromlist, true);
    await addFieldFromListConfirm.call(side, { name: 'LastName' });
    await addFieldFromListConfirm.call(side, { name: 'Photo', type: 'picture' });
    await addFieldFromListConfirm.call(side, { name: 'Id', type: 'barcode', default_value: '42' });
    await addFieldFromListConfirm.call(side, { name: 'Contact', type: 'qrcode', content: { type: 'vcard', firstName: '%%FirstName' } });
    await addFieldFromListConfirm.call(side, undefined);
    assert.deepEqual(created.map(c => c.options), [
        { type: 'label', name: 'LastName', value: '<<LastName>>' },
        { type: 'picture', name: 'Photo' },
        { type: 'barcode', name: 'Id', value: '42' },
        { type: 'qrcode', name: 'Contact', content: { type: 'vcard', firstName: '%%FirstName' } }
    ]);
    assert.ok(created.every(c => c.position.x === 100 && c.position.y === 50));
    // The last added field alone is selected
    assert.deepEqual(selected.map(f => f.options), [created[3].options]);

    await pasteFieldAtMouse.call(side, {}, { current: {} });
    assert.deepEqual(pasted, [{ x: 100, y: 50 }]);
});
