/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { getContentVariables } from '@leosac/cardrendering';
import { getTemplate, loadTemplate, cloneTemplate } from './json';

/**
 * Draw the card as printed: without visual helpers, and with the conditional renderings fully applied.
 * The card and its template are restored afterwards.
 *
 * @param data the card data to fill in the template with, if any
 * @param callback called with the renderer of each side, and with the setCardData report of each side when there is card data
 * @returns the result of the callback
 */
async function renderAsPrinted(data, callback)
{
    const template = cloneTemplate(getTemplate.call(this));
    const renderers = this.getSides.call(this).map(sideType => this.sides[sideType]);
    const settings = renderers.map(({data: {grid, card, designmode}}) => ({enabled: grid.enabled, ruler: grid.ruler, border: card.border, designmode: designmode}));
    const loadingSnapshot = this.loadingSnapshot;
    // Neither record the card data in the history nor notify the application of it
    this.loadingSnapshot = true;
    try {
        renderers.forEach(renderer => {
            renderer.features.fields.unselectField();
            if (renderer.data.grid.enabled) {
                renderer.features.grid.cleanGrid();
            }
            renderer.data.grid.enabled = false;
            renderer.data.grid.ruler = false;
            renderer.data.card.border = 0;
            renderer.data.designmode = false;
        });
        await loadTemplate.call(this, cloneTemplate(template));
        let reports = [];
        if (data) {
            reports = await Promise.all(renderers.map(renderer => renderer.setCardData(data)));
        }
        return await callback.call(this, renderers, reports);
    } finally {
        renderers.forEach((renderer, index) => {
            renderer.data.grid.enabled = settings[index].enabled;
            renderer.data.grid.ruler = settings[index].ruler;
            renderer.data.card.border = settings[index].border;
            renderer.data.designmode = settings[index].designmode;
        });
        try {
            await loadTemplate.call(this, template);
        } finally {
            this.loadingSnapshot = loadingSnapshot;
        }
    }
}

function printTemplate(data)
{
    return renderAsPrinted.call(this, data, (renderers, reports) => {
        const issues = getReportIssues.call(this, reports);
        // window.confirm is not available everywhere, such as in tests
        if (issues.length > 0 && typeof window.confirm === 'function' &&
            !window.confirm(this.props.t('print.issues', {issues: issues.join('\n'), interpolation: {escapeValue: false}}))) {
            return;
        }
        return openPrintWindow.call(this, renderers);
    });
}

/**
 * Lines describing the fields which would not be printed as expected, from the setCardData reports of the sides.
 */
function getReportIssues(reports)
{
    const t = this.props.t;
    const options = {interpolation: {escapeValue: false}};
    const fieldName = entry => entry.name || `${entry.type} ${entry.index + 1}`;
    return (reports ?? []).filter(Boolean).flatMap(report => [
        ...(report.overflow ?? []).map(entry => t('print.overflow', {field: fieldName(entry), value: entry.value, ...options})),
        ...(report.missing ?? []).map(entry => t('print.missing', {field: fieldName(entry), ...options})),
        ...(report.errors ?? []).map(entry => t('print.error', {field: fieldName(entry), error: entry.error, ...options}))
    ]);
}

function openPrintWindow(renderers)
{
    // If we're in front/back mode, we need twice the height.
    let height = 0;
    renderers.forEach(renderer => {
        height += renderer.graphics.renderer.canvas.height;
    });

    const mywindow = window.open('', 'Card', 'height=' + height + ',width=' + renderers[0].graphics.renderer.canvas.width);
    if (!mywindow) {
        // Blocked by the browser, which tells it
        return;
    }
    mywindow.document.write('<html><head><title>Card</title>');
    if (this.state.layout.size === 'cr80') {
        mywindow.document.write('<style>@page { size: 85.725mm 53.975mm; margin: 0; } body { overflow-x: visible; overflow-y: visible; }</style>');
    }
    mywindow.document.write('</head><body>');

    renderers.forEach(renderer => {
        renderer.graphics.renderer.render(renderer.graphics.stage);
        mywindow.document.write('<img src="' + renderer.graphics.renderer.canvas.toDataURL("image/png") + '" style="width: 100%; height: 100%" />');
    });

    mywindow.document.write('</body></html>');

    mywindow.document.close(); // necessary for IE >= 10
    mywindow.focus(); // necessary for IE >= 10
    mywindow.print();

    /*
    *   This part is used to close print window, because of Chrome choices we need to check
    *   manually each navigator. Yes, because lot of navigator include "Chrome" inside their userAgent.
    *   So, if navigator is Chrome, we add aventlistener, else, we just call close.
    *   If you find a better solution, fell free to change this !
    */
    let userAgent = mywindow.navigator.userAgent;
    if (userAgent.indexOf("Chrome") !== -1 && userAgent.indexOf("Edge") === -1 &&
        userAgent.indexOf("OPR") === -1 && userAgent.indexOf("Opera") === -1 &&
        userAgent.indexOf("SamsungBrowser") === -1)
            mywindow.addEventListener("afterprint", function(e) {mywindow.close();});
    else
        mywindow.close();
}

/**
 * Fields to fill in to print a card. QR codes generated from a content are replaced by the variables they use.
 */
function getAllNamedFields()
{
    const fields = [];
    const variables = [];
    this.getSides.call(this).forEach(sideType => {
        const renderer = this.sides[sideType];
        fields.push(...renderer.features.fields.getAllNamedFields().filter(field => !field.content));
        renderer.graphics.card?.children.forEach(child => variables.push(...getContentVariables(child.options?.content)));
    });

    const names = new Set(fields.map(field => field.name.toLowerCase()));
    variables.forEach(name => {
        if (!names.has(name.toLowerCase())) {
            names.add(name.toLowerCase());
            fields.push({type: 'label', name: name, value: ''});
        }
    });
    return fields;
}

function printCard()
{
    this.setState({
        show_printcard: true
    })
}

function printCardConfirm(data)
{
    return printTemplate.call(this, data);
}

export {
    printCardConfirm, printCard, getAllNamedFields, printTemplate, renderAsPrinted, getReportIssues
}