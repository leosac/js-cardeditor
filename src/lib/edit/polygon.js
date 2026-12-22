/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import * as PIXI from "pixi.js";

const MIN_POINTS = 3;
const LINE_POINTS = 2;
const CLOSE_DISTANCE = 8;
const DOUBLE_CLICK_DELAY = 300;

const SHAPE_POINTS = {
    rectangle: [{x: 0, y: 0}, {x: 1, y: 0}, {x: 1, y: 1}, {x: 0, y: 1}],
    triangle: [{x: 0, y: 1}, {x: 0.5, y: 0}, {x: 1, y: 1}]
};

/**
 * Field types drawn point by point
 */
function isDrawnByPoints(type) {
    return type === 'polygon' || type === 'line';
}

/**
 * Corners of a predefined shape, as polygon points. Undefined if the shape cannot be converted.
 */
function shapeToPoints(type) {
    return SHAPE_POINTS[type] ? SHAPE_POINTS[type].map(p => ({...p})) : undefined;
}

/**
 * Convert pixel points to a field box and points relative to that box (0 to 1).
 */
function pointsToGeometry(points) {
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    const width = Math.max(Math.max(...xs) - x, 1);
    const height = Math.max(Math.max(...ys) - y, 1);
    return {
        x, y, width, height,
        points: points.map(p => ({x: (p.x - x) / width, y: (p.y - y) / height}))
    };
}

/**
 * Pixel points of a polygon field, in the field own coordinates (not rotated).
 */
function getLocalPoints(options) {
    return options.points.map(p => ({x: p.x * options.width, y: p.y * options.height}));
}

/**
 * Compute new field options from pixel points expressed in the field current coordinates.
 * Fields rotate around their top left corner: moving it must follow the rotation to keep the points in place.
 */
function applyLocalPoints(options, localPoints) {
    const geometry = pointsToGeometry(localPoints);
    const cos = Math.cos(options.rotation || 0);
    const sin = Math.sin(options.rotation || 0);
    return {
        ...options,
        ...geometry,
        x: options.x + geometry.x * cos - geometry.y * sin,
        y: options.y + geometry.x * sin + geometry.y * cos
    };
}

/*
 * Drawing a new shape, point by point
 */

function destroyGraphics(graphics) {
    if (graphics && !graphics.destroyed) {
        if (graphics.parent) {
            graphics.parent.removeChild(graphics);
        }
        graphics.destroy();
    }
}

function drawOutline(graphics, points, closed) {
    graphics.clear();
    if (points.length > 1) {
        const path = points.flatMap(p => [p.x, p.y]);
        graphics.poly(path, closed).stroke({width: 3, color: 0xffffff});
        graphics.poly(path, closed).stroke({width: 1, color: 0x2626c9});
    }
}

function isNear(a, b, distance) {
    return Math.hypot(a.x - b.x, a.y - b.y) <= distance;
}

function canClose(renderer, position) {
    const { points } = renderer.data.fields.drawing;
    return points.length >= MIN_POINTS && isNear(position, points[0], CLOSE_DISTANCE / (renderer.data.grid.scale || 1));
}

function updateDrawingPreview(renderer, cursor) {
    const drawing = renderer.data.fields.drawing;
    if (!drawing) {
        return;
    }

    const card = renderer.graphics.card;
    if (!drawing.preview || drawing.preview.destroyed || drawing.preview.parent !== card) {
        // First call, or the stage was rebuilt meanwhile (eg. window resize)
        destroyGraphics(drawing.preview);
        drawing.preview = new PIXI.Graphics();
        drawing.preview.eventMode = 'none';
        card.addChild(drawing.preview);
    }

    const closing = cursor && canClose(renderer, cursor);
    drawOutline(drawing.preview, (cursor && !closing) ? [...drawing.points, cursor] : drawing.points, !!closing);
    drawing.points.forEach((p, index) => {
        const size = (index === 0 && closing) ? 10 : 6;
        drawing.preview.rect(p.x - size / 2, p.y - size / 2, size, size)
            .fill(index === 0 ? 0x2626c9 : 0x000000)
            .stroke({width: 1, color: 0xffffff});
    });
}

async function addDrawingPoint(renderer, position, type = 'polygon') {
    if (!renderer.data.fields.drawing) {
        renderer.data.fields.drawing = {type: type, points: []};
    }
    const { points } = renderer.data.fields.drawing;
    if (canClose(renderer, position)) {
        return finishDrawing(renderer);
    }

    const point = {x: Math.round(position.x), y: Math.round(position.y)};
    // Ignore the second click of a double click
    if (points.length === 0 || !isNear(point, points[points.length - 1], 1)) {
        points.push(point);
    }
    if (type === 'line' && points.length === LINE_POINTS) {
        return finishDrawing(renderer);
    }
    updateDrawingPreview(renderer);
}

/**
 * Create the field from the drawn points. Does nothing when there are not enough points yet.
 */
async function finishDrawing(renderer) {
    const drawing = renderer.data.fields.drawing;
    if (!drawing || drawing.points.length < (drawing.type === 'line' ? LINE_POINTS : MIN_POINTS)) {
        return undefined;
    }
    cancelDrawing(renderer);
    return selectNewField(renderer, await renderer.features.fields.createField({type: drawing.type, ...pointsToGeometry(drawing.points)}));
}

/**
 * Make a field added by the user, alone, the selection: it can be edited at once.
 */
function selectNewField(renderer, field) {
    if (field) {
        renderer.features.fields.unselectField();
        renderer.features.fields.selectField(field);
    }
    return field;
}

function cancelDrawing(renderer) {
    const drawing = renderer.data.fields.drawing;
    if (drawing) {
        renderer.data.fields.drawing = undefined;
        destroyGraphics(drawing.preview);
    }
}

/*
 * Editing the points of an existing shape
 */

function refreshSelectedSprites(renderer) {
    renderer.data.fields.selected.forEach(field => {
        if (field.selected) {
            field.removeChild(field.selected);
            field.selected.destroy({children: true});
            field.selected = renderer.features.fields.createSelectedSprite(field);
            field.addChild(field.selected);
        }
    });
}

function canEditPoints(field) {
    return !field.options.locked && (isDrawnByPoints(field.options.type) || SHAPE_POINTS[field.options.type] !== undefined);
}

/**
 * Show the point handles of the selected shape. Rectangles and triangles are converted to a free shape.
 */
async function startEditPoints(renderer) {
    const field = renderer.data.fields.selected[0];
    if (renderer.data.fields.selected.length !== 1 || !canEditPoints(field)) {
        return;
    }

    renderer.data.fields.editpoints = true;
    const points = shapeToPoints(field.options.type);
    if (points) {
        // History snapshots reference the current options, do not alter them
        field.options = {...field.options};
        await renderer.features.fields.updateField({type: 'polygon', points: points, cornerRadius: undefined});
    } else {
        refreshSelectedSprites(renderer);
    }
}

function stopEditPoints(renderer) {
    if (renderer.data.fields.editpoints) {
        renderer.data.fields.editpoints = false;
        refreshSelectedSprites(renderer);
    }
}

/**
 * Start dragging a corner, or the middle of the edge following it to insert a new one.
 */
function onPointDragStart(event, renderer, index, insert) {
    event.stopPropagation();
    if (renderer.data.fields.selected.length !== 1) {
        return;
    }

    const field = renderer.data.fields.selected[0];
    const edit = {points: getLocalPoints(field.options), index: index, insert: insert, changed: false};
    const now = Date.now();
    const last = renderer.data.fields.lastpointclick;
    renderer.data.fields.lastpointclick = undefined;
    if (!insert) {
        if (last && last.index === index && now - last.time < DOUBLE_CLICK_DELAY) {
            // Double click: remove the point
            if (field.options.type !== 'line' && edit.points.length > MIN_POINTS) {
                edit.points.splice(index, 1);
                edit.changed = true;
            }
            edit.index = undefined;
        } else {
            renderer.data.fields.lastpointclick = {index: index, time: now};
        }
    }
    field.global = event.global;
    field.pointedit = edit;
}

function onPointDragMove(renderer, field) {
    const edit = field.pointedit;
    if (!field.global || edit.index === undefined) {
        return;
    }

    const local = field.toLocal(field.global);
    const point = {x: Math.round(local.x), y: Math.round(local.y)};
    if (edit.insert) {
        edit.index += 1;
        edit.points.splice(edit.index, 0, point);
        edit.insert = false;
    } else if (!edit.changed && isNear(point, edit.points[edit.index], 1)) {
        // Not a real move, keep the original position
        return;
    }
    edit.points[edit.index] = point;
    edit.changed = true;
    renderer.data.fields.lastpointclick = undefined;

    if (!edit.outline) {
        edit.outline = new PIXI.Graphics();
        edit.outline.eventMode = 'none';
        field.addChild(edit.outline);
        field.alpha = 0.5;
        if (field.selected) {
            field.selected.visible = false;
        }
    }
    drawOutline(edit.outline, edit.points, field.options.type !== 'line');
}

/**
 * Apply the points to the field options.
 *
 * @returns true if the field has to be recreated
 */
function onPointDragEnd(field) {
    const edit = field.pointedit;
    field.pointedit = undefined;
    destroyGraphics(edit.outline);
    if (edit.changed) {
        // New object: history snapshots reference the previous options
        field.options = applyLocalPoints(field.options, edit.points);
    }
    return edit.changed;
}

export {
    isDrawnByPoints, refreshSelectedSprites, shapeToPoints, pointsToGeometry, getLocalPoints, applyLocalPoints,
    addDrawingPoint, updateDrawingPreview, finishDrawing, cancelDrawing, selectNewField,
    canEditPoints, startEditPoints, stopEditPoints, onPointDragStart, onPointDragMove, onPointDragEnd
}
