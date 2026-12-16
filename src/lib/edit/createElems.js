/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import $ from 'jquery';
import * as PIXI from "pixi.js";
import {
    onResizeStart, onRotationStart
} from './onEvent';
import { onPointDragStart } from './polygon';

function getResizeBoxSize() {
    if ($(window).width() <= 759 || $(window).height() <= 759)
        return 12;
    else
        return 8;
}

function createResizeBox(cardside, position, scale) {
    const container = new PIXI.Container();
    container.eventMode  = 'static';
    const rbox = new PIXI.Graphics();
    const boxsize = getResizeBoxSize();
    rbox.rect(0, 0, boxsize / scale.x, boxsize / scale.y).fill(0x000000).stroke({width: 1, color: 0xffffff});
    container.addChild(rbox);
    if (position === 'top' || position === 'bottom')
    {
        container.cursor = 'ns-resize';
    }
    else if (position === 'rightBottom' || position === 'leftTop')
    {
        container.cursor = 'nwse-resize';
    }
    else if (position === 'leftBottom' || position === 'rightTop')
    {
        container.cursor = 'nesw-resize';
    }
    else
    {
        container.cursor = 'ew-resize';
    }
    container
        .on('mousedown', (event) =>
        {
            onResizeStart(event, cardside, position);
        })
        .on('touchstart', (event) =>
        {
            onResizeStart(event, cardside, position);
        });
    return container;
}

function createRotationBox(cardside, position, scale) {
    const container = new PIXI.Container();
    const rbox = new PIXI.Graphics();
    rbox.rect(0, 0, 6 / scale.x, 6 / scale.y).fill(0x000000).stroke({width: 1, color: 0xffffff});
    container.addChild(rbox);
    container.eventMode  = 'static';
    container.cursor = 'grab';
    container
        .on('mousedown', (event) =>
        {
            onRotationStart(event, cardside, position);
        })
        .on('touchstart', (event) =>
        {
            onRotationStart(event, cardside, position);
        });
    return container;
}

/**
 * Handle of a free shape point. With insert, handle of the middle of an edge, to add a point after the given index.
 */
function createPointBox(cardside, index, insert, scale) {
    const container = new PIXI.Container();
    container.eventMode = 'static';
    container.cursor = insert ? 'copy' : 'move';
    const rbox = new PIXI.Graphics();
    const boxsize = insert ? getResizeBoxSize() * 0.75 : getResizeBoxSize();
    const width = boxsize / scale.x;
    const height = boxsize / scale.y;
    rbox.rect(-width / 2, -height / 2, width, height)
        .fill(insert ? 0xffffff : 0x000000)
        .stroke({width: 1, color: insert ? 0x000000 : 0xffffff});
    container.addChild(rbox);
    container
        .on('mousedown', (event) =>
        {
            onPointDragStart(event, cardside, index, insert);
        })
        .on('touchstart', (event) =>
        {
            onPointDragStart(event, cardside, index, insert);
        });
    return container;
}

export {
    createPointBox, createResizeBox, createRotationBox, getResizeBoxSize
}