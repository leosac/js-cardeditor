/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/

import { refreshSelectedSprites, selectNewField, stopEditPoints } from './polygon';

/**
 * The selected field may have been changed (resized, points edited...) since its selection:
 * have the dialogs reinitialized with the current values, not to restore the old ones on submit.
 */
function refreshedSelection(renderer, state)
{
    return {
        selectedfield: renderer.data.fields.selected[0].options,
        selectionrev: state.selectionrev + 1
    };
}

function editInternalField()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        this.setState(state => ({
            ...refreshedSelection(this.renderer, state),
            show_field: true
        }));
        this.renderer.sortByZIndex();
    }
}

function editFieldBorder()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        this.setState(state => ({
            ...refreshedSelection(this.renderer, state),
            show_fieldborder: true
        }));
        this.renderer.sortByZIndex();
    }
}

function editConditionalRenderingField()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        this.setState(state => ({
            ...refreshedSelection(this.renderer, state),
            show_conditionalrendering: true
        }));
    }
}

function editField()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        const type = this.renderer.data.fields.selected[0].options.type;
        this.setState(state => ({
            ...refreshedSelection(this.renderer, state),
            ['show_field_' + type]: true
        }));
    }
}

function integerFieldProperty(v) {
    if (v === undefined) {
        return undefined;
    }

    return parseInt(v);
}

function floatFieldProperty(v) {
    if (v === undefined) {
        return undefined;
    }

    return parseFloat(v);
}

/**
 * Optional size: undefined, so not saved in the template, unless it is a positive number.
 */
function positiveFieldProperty(v) {
    const number = parseFloat(v);
    return number > 0 ? number : undefined;
}

/**
 * Names of the card data known by the editor, which can be used as variables.
 */
function getVariableNames(editor) {
    const names = [...(editor.props.fieldlist ?? []), ...editor.getAllNamedFields()]
        // Variables are made of letters, digits and underscores only
        .filter(field => !['picture', 'fingerprint'].includes(field.type) && /^\w+$/.test(field.name))
        .map(field => field.name);
    return [...new Map(names.map(name => [name.toLowerCase(), name])).values()];
}

/**
 * Card position of a mouse event. Canvas pixels are scaled by the zoom, unlike card positions.
 */
function getCardPosition(renderer, ev, canvas)
{
    const pos = renderer.features.fields.getMousePos(canvas.current, ev);
    const scale = renderer.data.grid.scale || 1;
    return {
        x: Math.max(pos.x / scale - renderer.graphics.card.x, 0),
        y: Math.max(pos.y / scale - renderer.graphics.card.y, 0)
    };
}

function pasteFieldAtMouse(ev, canvas)
{
    const pos = getCardPosition(this.renderer, ev, canvas);
    return this.renderer.features.fields.pasteField(pos.x, pos.y);
}

function addFieldFromList(ev, canvas)
{
    const pos = getCardPosition(this.renderer, ev, canvas);
    this.setState({
        add_x: pos.x,
        add_y: pos.y,
        show_addfieldfromlist: true
    });
}

async function addFieldFromListConfirm(f)
{
    if (!f)
    {
        return;
    }

    const options = {type: f.type ?? 'label', name: f.name};
    if (f.content)
    {
        // The value is generated from it
        options.content = {...f.content};
    }
    else if (f.default_value !== undefined)
    {
        options.value = f.default_value;
    }
    else if (options.type === 'label')
    {
        options.value = '<<' + f.name + '>>';
    }
    selectNewField(this.renderer, await this.renderer.features.fields.createField(options, {x: this.state.add_x, y: this.state.add_y}));
}

function bringToFront()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        this.renderer.data.fields.selected.forEach(field => {
            if (field.options.zIndex === undefined) {
                field.options.zIndex = 0;
            }
            field.options.zIndex += 9;
        });
        this.renderer.sortByZIndex();
        this.renderer.handleOnChange();
    }
}

function sendToBack()
{
    if (this.renderer.data.fields.selected.length > 0)
    {
        this.renderer.data.fields.selected.forEach(field => {
            field.options.zIndex = 0;
        });
        this.renderer.sortByZIndex();
        this.renderer.handleOnChange();
    }
}

/**
 * Lock the selected fields, or unlock them if they all are locked.
 */
function toggleLock()
{
    const selected = this.renderer.data.fields.selected;
    if (selected.length > 0)
    {
        const locked = !selected.every(field => field.options.locked);
        stopEditPoints(this.renderer);
        selected.forEach(field => {
            field.options.locked = locked || undefined;
        });
        refreshSelectedSprites(this.renderer);
        this.renderer.handleOnChange();
    }
}

export {
    editField, editFieldBorder, editInternalField, editConditionalRenderingField, addFieldFromList, addFieldFromListConfirm, pasteFieldAtMouse, integerFieldProperty, floatFieldProperty, positiveFieldProperty, getVariableNames, toggleLock, bringToFront, sendToBack
}