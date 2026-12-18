/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

/*
 * Layout guides (layout.assets of the template): shown over the card while designing it, never printed.
 */

// Guides offered by the card renderer, in display order
const LAYOUT_GUIDES = ['safetyarea', 'contactchip', 'magstripe_5to16', 'magstripe_1to2', 'luggagetagslot'];

// A card with a slot punch has neither a chip nor a magnetic stripe
const CONFLICTS = {
    luggagetagslot: ['contactchip', 'magstripe_5to16', 'magstripe_1to2'],
    contactchip: ['luggagetagslot'],
    magstripe_5to16: ['luggagetagslot'],
    magstripe_1to2: ['luggagetagslot']
};
// A card has a single magnetic stripe: showing one hides the other
const REPLACES = {
    magstripe_5to16: ['magstripe_1to2'],
    magstripe_1to2: ['magstripe_5to16']
};

/**
 * Guides the application lets the user show (all of them by default)
 */
function getLayoutGuides(enabled) {
    return LAYOUT_GUIDES.filter(guide => !enabled || enabled[guide]);
}

/**
 * Whether a guide can be toggled: a shown guide can always be hidden, a hidden one cannot be shown with a guide it conflicts with
 */
function canToggleLayoutGuide(assets, guide) {
    return !!assets?.[guide] || !(CONFLICTS[guide] ?? []).some(other => assets?.[other]);
}

/**
 * Layout assets with a guide shown or hidden. Only shown guides are saved: undefined when none is.
 * A guide conflicting with the shown ones is not shown, and showing a magnetic stripe hides the other one.
 */
function setLayoutGuide(assets, guide, shown) {
    if (shown && !canToggleLayoutGuide(assets, guide)) {
        return assets;
    }
    const replaced = shown ? Object.fromEntries((REPLACES[guide] ?? []).map(other => [other, false])) : {};
    const next = Object.fromEntries(Object.entries({...assets, ...replaced, [guide]: shown}).filter(([, value]) => value));
    return Object.keys(next).length > 0 ? next : undefined;
}

// Geometry of the guides, as the card renderer draws them (ISO/IEC 7816-2 contacts, ISO/IEC 7811 magnetic stripes), in mm
const CHIP_COLUMNS = [[10.25, 12.25], [17.87, 19.87]];
const CHIP_ROWS = [[19.23, 20.93], [21.77, 23.47], [24.31, 26.01], [26.85, 28.55]];
const CHIP_MARGIN = 1.2;
const MAGSTRIPE_TOP = 5.66;
const MAGSTRIPE_HEIGHTS = {magstripe_1to2: 12.7, magstripe_5to16: 7.94};
const SLOT = {top: 3.5, width: 14.3, height: 3.2};

/**
 * Physical parts of the card that its guides stand for, on one side, in mm from the top left corner of that side as seen.
 * The safety area only helps to design the card: it is not part of it.
 *
 * @param assets the shown guides (layout.assets of the template)
 * @param card {width, height, orientation} the card as seen, in mm
 * @param side 'front' or 'back'
 * @returns {chip, contacts, magstripe, slot}: rectangles {x, y, width, height} (contacts: a list of them), undefined when not shown
 */
function getPhysicalGuides(assets, card, side) {
    const portrait = card.orientation === 'portrait';
    // Positions are given for a landscape card: turn them along with the card, as the renderer does
    function toCard(rect) {
        if (!portrait) {
            return rect;
        }
        return side === 'back'
            ? {x: rect.y, y: card.height - rect.x - rect.width, width: rect.height, height: rect.width}
            : {x: card.width - rect.y - rect.height, y: rect.x, width: rect.height, height: rect.width};
    }
    const guides = {};
    if (assets?.contactchip && side !== 'back') {
        const x = CHIP_COLUMNS[0][0] - CHIP_MARGIN;
        const y = CHIP_ROWS[0][0] - CHIP_MARGIN;
        const right = CHIP_COLUMNS[CHIP_COLUMNS.length - 1][1] + CHIP_MARGIN;
        const bottom = CHIP_ROWS[CHIP_ROWS.length - 1][1] + CHIP_MARGIN;
        guides.chip = toCard({x, y, width: right - x, height: bottom - y});
        guides.contacts = CHIP_COLUMNS.flatMap(([left, right]) => CHIP_ROWS.map(([top, bottom]) => toCard({x: left, y: top, width: right - left, height: bottom - top})));
    }
    const stripe = Object.keys(MAGSTRIPE_HEIGHTS).find(guide => assets?.[guide]);
    if (stripe && side !== 'front') {
        guides.magstripe = toCard({x: 0, y: MAGSTRIPE_TOP, width: portrait ? card.height : card.width, height: MAGSTRIPE_HEIGHTS[stripe]});
    }
    // Centered on the top edge of the side as seen, on both sides: the same hole, seen from the front or from the back
    if (assets?.luggagetagslot) {
        guides.slot = {x: (card.width - SLOT.width) / 2, y: SLOT.top, width: SLOT.width, height: SLOT.height};
    }
    return guides;
}

export {
    LAYOUT_GUIDES, getLayoutGuides, canToggleLayoutGuide, setLayoutGuide, getPhysicalGuides
}
