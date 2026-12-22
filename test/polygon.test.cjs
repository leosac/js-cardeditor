const assert = require('node:assert/strict');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { test, before } = require('node:test');

class Graphics {
    constructor() {
        this.destroyed = false;
        for (const name of ['clear', 'poly', 'rect', 'fill', 'stroke']) {
            this[name] = () => this;
        }
    }
    destroy() { this.destroyed = true; }
}

let polygon;

before(async () => {
    const filename = path.resolve(__dirname, '..', 'src', 'lib', 'edit', 'polygon.js');
    const { transformAsync } = await import('@babel/core');
    const { code } = await transformAsync(await readFile(filename, 'utf8'), {
        filename,
        babelrc: false,
        configFile: false,
        presets: [['@babel/preset-env', { targets: { node: 'current' }, modules: 'commonjs' }]]
    });
    const module = { exports: {} };
    new Function('module', 'exports', 'require', code)(module, module.exports, () => ({ Graphics }));
    polygon = module.exports;
});

function createRenderer(selected = []) {
    const card = {
        children: [],
        addChild(child) { this.children.push(child); child.parent = this; },
        removeChild(child) { this.children = this.children.filter(c => c !== child); child.parent = null; }
    };
    const created = [];
    return {
        created,
        graphics: { card },
        data: { grid: { scale: 1 }, fields: { selected } },
        features: {
            fields: {
                createField: async options => { created.push(options); return { options }; },
                unselectField() { selected.length = 0; },
                selectField(field) { selected.push(field); },
                updateField: async options => Object.assign(selected[0].options, options)
            }
        }
    };
}

// Card position of each point of a field
function cardPoints(options) {
    const cos = Math.cos(options.rotation);
    const sin = Math.sin(options.rotation);
    return polygon.getLocalPoints(options).map(p => ({
        x: options.x + p.x * cos - p.y * sin,
        y: options.y + p.x * sin + p.y * cos
    }));
}

function createPolygonField(rotation = 0) {
    return {
        options: {
            type: 'polygon', x: 10, y: 20, width: 100, height: 50, rotation, name: 'shape',
            points: polygon.shapeToPoints('rectangle')
        },
        addChild(child) { child.parent = this; },
        removeChild: () => {},
        toLocal: point => point
    };
}

const click = { stopPropagation: () => {}, global: { x: 0, y: 0 } };

test('points are stored relative to their bounding box', () => {
    const geometry = polygon.pointsToGeometry([{ x: 10, y: 60 }, { x: 35, y: 20 }, { x: 110, y: 40 }]);
    assert.deepEqual(geometry, {
        x: 10, y: 20, width: 100, height: 40,
        points: [{ x: 0, y: 1 }, { x: 0.25, y: 0 }, { x: 1, y: 0.5 }]
    });
});

test('aligned points keep a usable box', () => {
    const geometry = polygon.pointsToGeometry([{ x: 0, y: 5 }, { x: 10, y: 5 }, { x: 20, y: 5 }]);
    assert.equal(geometry.height, 1);
    assert.ok(geometry.points.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)));
});

test('moving a corner leaves the others in place, rotated or not', () => {
    for (const rotation of [0, 0.7, -2]) {
        const { options } = createPolygonField(rotation);
        const initial = cardPoints(options);
        const local = polygon.getLocalPoints(options);
        local[0] = { x: -30, y: -15 };
        const updated = polygon.applyLocalPoints(options, local);
        const moved = cardPoints(updated);
        for (const index of [1, 2, 3]) {
            assert.ok(Math.abs(moved[index].x - initial[index].x) < 1e-9);
            assert.ok(Math.abs(moved[index].y - initial[index].y) < 1e-9);
        }
        assert.equal(updated.width, 130);
        assert.equal(updated.height, 65);
        assert.equal(options.width, 100, 'previous options are used by the history');
    }
});

test('drawing is closed by clicking the first point', async () => {
    const renderer = createRenderer();
    for (const p of [{ x: 10, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 10 }, { x: 60, y: 50 }]) {
        await polygon.addDrawingPoint(renderer, p);
    }
    assert.equal(renderer.data.fields.drawing.points.length, 3, 'double clicks do not duplicate points');
    assert.equal(renderer.graphics.card.children.length, 1);
    await polygon.addDrawingPoint(renderer, { x: 13, y: 12 });
    assert.equal(renderer.created.length, 1);
    assert.equal(renderer.created[0].type, 'polygon');
    assert.equal(renderer.created[0].width, 50);
    assert.equal(renderer.created[0].points.length, 3);
    assert.deepEqual(renderer.data.fields.selected.map(f => f.options), renderer.created, 'the drawn field is selected');
    assert.equal(renderer.data.fields.drawing, undefined);
    assert.equal(renderer.graphics.card.children.length, 0);
});

test('drawing needs 3 points and can be cancelled', async () => {
    const renderer = createRenderer();
    await polygon.addDrawingPoint(renderer, { x: 10, y: 10 });
    await polygon.addDrawingPoint(renderer, { x: 60, y: 10 });
    await polygon.finishDrawing(renderer);
    assert.equal(renderer.created.length, 0);
    assert.equal(renderer.data.fields.drawing.points.length, 2);
    polygon.cancelDrawing(renderer);
    assert.equal(renderer.data.fields.drawing, undefined);
    assert.equal(renderer.graphics.card.children.length, 0);
});

test('rectangles and triangles are converted without altering the previous options', async () => {
    for (const [type, count] of [['rectangle', 4], ['triangle', 3]]) {
        const options = { type, name: 'shape', color: '#123456', width: 10, height: 20 };
        const field = { options };
        const renderer = createRenderer([field]);
        await polygon.startEditPoints(renderer);
        assert.equal(field.options.type, 'polygon');
        assert.equal(field.options.points.length, count);
        assert.equal(field.options.color, '#123456');
        assert.equal(options.type, type);
        assert.equal(options.points, undefined);
    }
});

test('dragging an edge inserts a point', () => {
    const field = createPolygonField();
    const renderer = createRenderer([field]);
    polygon.onPointDragStart(click, renderer, 3, true);
    field.global = { x: -20, y: 25 };
    polygon.onPointDragMove(renderer, field);
    field.global = { x: -40, y: 25 };
    polygon.onPointDragMove(renderer, field);
    assert.equal(polygon.onPointDragEnd(field), true);
    assert.equal(field.options.points.length, 5);
    assert.deepEqual(cardPoints(field.options)[4], { x: -30, y: 45 });
});

test('double clicking a corner removes it, down to 3 points', () => {
    const field = createPolygonField();
    const renderer = createRenderer([field]);
    const doubleClick = () => {
        polygon.onPointDragStart(click, renderer, 0, false);
        assert.equal(polygon.onPointDragEnd(field), false);
        polygon.onPointDragStart(click, renderer, 0, false);
        return polygon.onPointDragEnd(field);
    };
    assert.equal(doubleClick(), true);
    assert.equal(field.options.points.length, 3);
    assert.equal(doubleClick(), false);
    assert.equal(field.options.points.length, 3);
});
