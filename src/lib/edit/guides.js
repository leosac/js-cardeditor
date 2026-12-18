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

export {
    LAYOUT_GUIDES, getLayoutGuides, canToggleLayoutGuide, setLayoutGuide
}
