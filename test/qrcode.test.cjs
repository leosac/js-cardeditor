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

const cardrendering = {
    // The real generator is tested in js-cardrendering
    buildQRContent: content => content.address ? 'mailto:' + content.address : '',
    getContentVariables: content => Object.values(content ?? {}).flatMap(value => [...String(value).matchAll(/%%(\w+)/g)].map(match => match[1]))
};

async function renderDialog(field, submitted) {
    const Properties = (await load('src/lib/components/Fields/QrCodeProperties.js', {
        'react-i18next': { withTranslation: () => component => component },
        '@leosac/cardrendering': cardrendering,
        '../../edit/fields': await load('src/lib/edit/fields.js', { './polygon': {} }),
        '../DesignerModal': ({ children, onSubmit }) => React.createElement('div', null, children,
            React.createElement('button', { onClick: onSubmit }, 'ok'))
    })).default;
    const editor = {
        props: { fieldlist: [{ name: 'Email' }, { name: 'Photo', type: 'picture' }] },
        getAllNamedFields: () => [{ name: 'email', type: 'label' }, { name: 'Not a variable', type: 'label' }]
    };
    return render(React.createElement(Properties, { t: key => key, show: true, editor, field, onSubmit: options => submitted.push(options) }));
}

test('raw QR codes are edited as before', async () => {
    const submitted = [];
    const view = await renderDialog({ value: 'https://a', ecLevel: 'Q' }, submitted);
    fireEvent.change(view.getByPlaceholderText('Text'), { target: { value: 'https://b' } });
    fireEvent.click(view.getByText('ok'));
    assert.deepEqual(submitted, [{ content: undefined, value: 'https://b', ecLevel: 'Q' }]);
});

test('a content type can be selected, filled in and removed', async () => {
    const submitted = [];
    const view = await renderDialog({ value: 'https://a', ecLevel: 'M' }, submitted);
    const type = view.getByLabelText('qrcode.contenttype');
    fireEvent.change(type, { target: { value: 'email' } });
    assert.ok(view.getByRole('alert'));
    fireEvent.change(view.getByLabelText('qrcode.address *'), { target: { value: '%%Email' } });
    assert.equal(view.queryByRole('alert'), null);
    assert.deepEqual([...view.container.querySelectorAll('datalist option')].map(o => o.value), ['%%email']);
    fireEvent.change(view.getByLabelText('qrcode.subject'), { target: { value: 'Hi' } });
    fireEvent.change(view.getByLabelText('qrcode.subject'), { target: { value: '' } });
    fireEvent.click(view.getByText('ok'));
    assert.deepEqual(submitted.pop(), { content: { type: 'email', address: '%%Email' }, value: 'mailto:%%Email', ecLevel: 'M' });

    fireEvent.change(type, { target: { value: '' } });
    fireEvent.click(view.getByText('ok'));
    assert.deepEqual(submitted.pop(), { content: undefined, value: 'https://a', ecLevel: 'M' });
});

test('every content type has a translated label for its inputs', async () => {
    for (const language of ['en', 'fr']) {
        const labels = require(`../src/locales/${language}/translation.json`).qrcode;
        const view = await renderDialog({ value: 'https://a', ecLevel: 'M' }, []);
        const type = view.getByLabelText('qrcode.contenttype');
        for (const option of [...type.options].map(o => o.value)) {
            fireEvent.change(type, { target: { value: option } });
            for (const [, key] of view.container.textContent.matchAll(/qrcode\.([a-zA-Z_]+?)(?=qrcode|properties| |$)/g)) {
                assert.ok(labels[key], `${language}: ${key}`);
            }
        }
        cleanup();
    }
});

test('printing asks for the variables of the QR codes instead of their text', async () => {
    const { getAllNamedFields } = await load('src/lib/edit/print.js', { '@leosac/cardrendering': cardrendering, './json': {} });
    const side = fields => ({
        features: { fields: { getAllNamedFields: () => fields.filter(f => f.name) } },
        graphics: { card: { children: [{}, ...fields.map(options => ({ options }))] } }
    });
    const designer = {
        getSides: () => ['front', 'back'],
        sides: {
            front: side([
                { type: 'label', name: 'FirstName', value: 'A' },
                { type: 'qrcode', name: 'Contact', value: 'x', content: { type: 'vcard', firstName: '%%FIRSTNAME', email: '%%Email' } },
                { type: 'qrcode', name: 'Link', value: 'https://a' }
            ]),
            back: side([{ type: 'qrcode', content: { type: 'email', address: '%%email' } }])
        }
    };
    assert.deepEqual(getAllNamedFields.call(designer).map(f => [f.type, f.name, f.value]), [
        ['label', 'FirstName', 'A'], ['qrcode', 'Link', 'https://a'], ['label', 'Email', '']
    ]);
});
