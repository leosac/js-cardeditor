function getTemplate() {
    const tpl = {
        name: this.state.name,
        layout: this.state.layout,
        sides: {}
    };
    tpl.sides.front = this.sides.front.getTemplate();
    if (this.state.hasBack) {
        tpl.sides.back = this.sides.back.getTemplate();
    }
    return tpl;
}

async function loadTemplate(tpl) {
    if (!tpl.layout) {
        tpl.layout = {
            size: 'cr80',
            orientation: 'landscape'
        };
    }
    if (!tpl.sides) {
        tpl.sides = {};
    }

    const hasBack = (tpl.sides.back !== undefined);
    this.setState({
        name: tpl.name,
        layout: tpl.layout,
        hasBack: hasBack,
        // Never leave the hidden back tab selected
        ...(hasBack ? {} : {activeSide: 'front'})
    });
    
    const stages = [this.sides.front.createCardStage(tpl.layout, tpl.sides.front, false)];
    if (this.sides.back) {
        stages.push(this.sides.back.createCardStage(tpl.layout, tpl.sides.back, false));
    }
    await Promise.all(stages);
    // (Re)start rendering loops, the back side one may not be running yet
    this.animate();
}

function toJson() {
    const tpl = getTemplate.call(this);
    return JSON.stringify(tpl, null, 2);
}

function fromJson(json) {
    const tpl = JSON.parse(json);
    return loadTemplate.call(this, tpl);
}

/**
 * Copy of a template, sharing nothing with the fields of the card. Texts and pictures are not duplicated in memory.
 */
function cloneTemplate(value) {
    if (Array.isArray(value)) {
        return value.map(cloneTemplate);
    }
    if (value !== null && typeof value === 'object') {
        return Object.fromEntries(Object.entries(value).map(([key, v]) => [key, cloneTemplate(v)]));
    }
    return value;
}

async function reloadTemplate() {
    const tpl = getTemplate.call(this);
    return loadTemplate.call(this, tpl);
}

export {
    toJson, fromJson, getTemplate, loadTemplate, reloadTemplate, cloneTemplate
}