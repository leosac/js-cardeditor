/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

/*
 * Predefined free shapes: polygon fields created in one click.
 */

const PRESET_PREFIX = 'preset:';
// Largest side of a new shape, as the other shapes
const PRESET_SIZE = 75;

function regular(count, radius = 1, offset = 0) {
    return Array.from({length: count}, (_, i) => {
        const angle = -Math.PI / 2 + offset + (2 * Math.PI * i) / count;
        return {x: radius * Math.cos(angle), y: radius * Math.sin(angle)};
    });
}

function star(branches, inner) {
    const outer = regular(branches);
    const inside = regular(branches, inner, Math.PI / branches);
    return outer.flatMap((p, i) => [p, inside[i]]);
}

function heart() {
    return Array.from({length: 48}, (_, i) => {
        const t = (2 * Math.PI * i) / 48;
        return {
            x: 16 * Math.pow(Math.sin(t), 3),
            y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))
        };
    });
}

function arc(cx, cy, radius, from, to, steps = 6) {
    return Array.from({length: steps + 1}, (_, i) => {
        const angle = from + ((to - from) * i) / steps;
        return {x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle)};
    });
}

function bubble() {
    const r = 14, w = 100, h = 70;
    return [
        ...arc(r, r, r, Math.PI, 1.5 * Math.PI),
        ...arc(w - r, r, r, 1.5 * Math.PI, 2 * Math.PI),
        ...arc(w - r, h - r, r, 0, 0.5 * Math.PI),
        // Tail on the bottom edge
        {x: 45, y: h}, {x: 15, y: 96}, {x: 27, y: h},
        ...arc(r, h - r, r, 0.5 * Math.PI, Math.PI)
    ];
}

// Quadratic curve from a to b, without its first point
function curve(a, control, b, steps = 8) {
    return Array.from({length: steps}, (_, i) => {
        const t = (i + 1) / steps;
        const u = 1 - t;
        return {
            x: u * u * a.x + 2 * u * t * control.x + t * t * b.x,
            y: u * u * a.y + 2 * u * t * control.y + t * t * b.y
        };
    });
}

function shield() {
    const right = curve({x: 100, y: 45}, {x: 98, y: 82}, {x: 50, y: 100});
    const left = right.slice(0, -1).reverse().map(p => ({x: 100 - p.x, y: p.y}));
    return [{x: 0, y: 10}, {x: 50, y: 0}, {x: 100, y: 10}, {x: 100, y: 45}, ...right, ...left, {x: 0, y: 45}];
}

// Open padlock: its shackle is lifted out of the body on the right, so that the shape has no hole
function padlock() {
    return [
        {x: 0, y: 100}, {x: 0, y: 45}, {x: 15, y: 45},
        ...arc(50, 30, 35, Math.PI, 2 * Math.PI, 10),
        {x: 85, y: 38}, {x: 72, y: 38},
        ...arc(50, 30, 22, 2 * Math.PI, Math.PI, 10),
        {x: 28, y: 45}, {x: 100, y: 45}, {x: 100, y: 100}
    ];
}

function gear(teeth = 8) {
    const step = (2 * Math.PI) / teeth;
    return Array.from({length: teeth}, (_, i) => i * step).flatMap(angle => [
        [angle - 0.17, 0.78], [angle - 0.11, 1], [angle + 0.11, 1], [angle + 0.17, 0.78]
    ].map(([a, r]) => ({x: r * Math.cos(a), y: r * Math.sin(a)})));
}

const xy = list => list.map(([x, y]) => ({x, y}));

const ARROW = [[0, 30], [60, 30], [60, 5], [100, 50], [60, 95], [60, 70], [0, 70]];

const PRESETS = {
    star5: () => star(5, 0.4),
    star6: () => star(6, 0.58),
    starburst: () => star(16, 0.75),
    pentagon: () => regular(5),
    hexagon: () => regular(6, 1, Math.PI / 6),
    octagon: () => regular(8, 1, Math.PI / 8),
    diamond: () => xy([[40, 0], [80, 50], [40, 100], [0, 50]]),
    parallelogram: () => xy([[25, 0], [150, 0], [125, 60], [0, 60]]),
    heart: heart,
    tree: () => xy([[50, 0], [72, 28], [62, 28], [82, 55], [70, 55], [92, 82], [56, 82], [56, 100], [44, 100],
        [44, 82], [8, 82], [30, 55], [18, 55], [38, 28], [28, 28]]),
    arrow_right: () => xy(ARROW),
    arrow_left: () => xy(ARROW.map(([x, y]) => [-x, y])),
    arrow_up: () => xy(ARROW.map(([x, y]) => [y, -x])),
    arrow_down: () => xy(ARROW.map(([x, y]) => [y, x])),
    cross: () => xy([[35, 0], [65, 0], [65, 35], [100, 35], [100, 65], [65, 65], [65, 100], [35, 100],
        [35, 65], [0, 65], [0, 35], [35, 35]]),
    lightning: () => xy([[55, 0], [20, 55], [48, 55], [38, 100], [82, 42], [54, 42], [70, 0]]),
    bubble: bubble,
    // Forked ends, for a "VISITOR" or "STAFF" banner
    ribbon: () => xy([[0, 0], [160, 0], [146, 25], [160, 50], [0, 50], [14, 25]]),
    tag: () => xy([[0, 0], [115, 0], [150, 50], [115, 100], [0, 100]]),
    // Diagonal band, to put in a corner of the card
    cornerband: () => xy([[0, 55], [55, 0], [100, 0], [0, 100]]),
    shield: shield,
    checkmark: () => xy([[0, 58], [14, 44], [36, 66], [86, 8], [100, 22], [36, 94]]),
    padlock: padlock,
    gear: () => gear()
};

const PRESET_SHAPES = Object.keys(PRESETS);

const round = value => Math.round(value * 10000) / 10000;

/**
 * Polygon options of a predefined shape: its points relative to its box (0 to 1), and the box size keeping its proportions.
 * Undefined for an unknown shape.
 */
function getPresetShape(name) {
    if (!Object.hasOwn(PRESETS, name)) {
        return undefined;
    }
    const raw = PRESETS[name]();
    const xs = raw.map(p => p.x), ys = raw.map(p => p.y);
    const left = Math.min(...xs), top = Math.min(...ys);
    const width = Math.max(...xs) - left, height = Math.max(...ys) - top;
    const ratio = width / height;
    return {
        type: 'polygon',
        width: Math.round(ratio >= 1 ? PRESET_SIZE : PRESET_SIZE * ratio),
        height: Math.round(ratio >= 1 ? PRESET_SIZE / ratio : PRESET_SIZE),
        points: raw.map(p => ({x: round((p.x - left) / width), y: round((p.y - top) / height)}))
    };
}

/**
 * Factory type creating a predefined shape on click
 */
function presetFactory(name) {
    return PRESET_PREFIX + name;
}

/**
 * Predefined shape options of a factory type, undefined if it is not a predefined shape
 */
function getPresetFactoryShape(factorytype) {
    return (typeof factorytype === 'string' && factorytype.startsWith(PRESET_PREFIX)) ?
        getPresetShape(factorytype.substring(PRESET_PREFIX.length)) : undefined;
}

export {
    PRESET_SHAPES, getPresetShape, presetFactory, getPresetFactoryShape
}
