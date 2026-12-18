/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { renderAsPrinted } from './print';

/**
 * Show a 3D preview of the card. Each side is rendered as printed, with its pictures, codes and background.
 * The layout guides are never printed: the preview shows the physical parts they stand for (chip, magnetic stripe, slot punch).
 */
async function preview3D()
{
    const sides = await renderAsPrinted.call(this, undefined, renderers => renderers.map(renderer => {
        const canvas = renderer.createCanvas();
        return {image: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height};
    }));
    const {card} = this.sides.front.data;
    const toMm = value => value * 25.4 / card.layout.dpi;
    this.setState({
        show_preview3d: true,
        preview3d: {
            front: sides[0],
            back: sides[1],
            card: {width: toMm(card.width), height: toMm(card.height), orientation: this.state.layout.orientation},
            assets: this.state.layout.assets
        }
    });
}

export {
    preview3D
}
