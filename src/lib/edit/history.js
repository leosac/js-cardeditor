/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { getTemplate, loadTemplate, cloneTemplate } from './json';

async function undoTemplate()
{
    if (this.state.snapshots.undo.length > 1) {
        let snapshot = this.state.snapshots.undo.pop();
        addSnapshotToHistory.call(this, this.state.snapshots.redo, snapshot);
        snapshot = this.state.snapshots.undo[this.state.snapshots.undo.length - 1];

        await loadSnapshot.call(this, snapshot);
    }
}

async function redoTemplate()
{
    if (this.state.snapshots.redo.length > 0) {
        let snapshot = this.state.snapshots.redo.pop();
        addSnapshotToHistory.call(this, this.state.snapshots.undo, snapshot);

        await loadSnapshot.call(this, snapshot);
    }
}

async function loadSnapshot(snapshot)
{
    // Recreating the fields raises change events: they must not be recorded as new snapshots
    this.loadingSnapshot = true;
    try {
        // The loaded fields are going to be altered, not the snapshot
        await loadTemplate.call(this, cloneTemplate(snapshot.content));
    } finally {
        this.loadingSnapshot = false;
    }
}

function viewHistory()
{
    this.state.snapshots.history = this.state.snapshots.undo.concat(this.state.snapshots.redo).reverse();
    this.setState({
        snapshots: this.state.snapshots,
        show_history: true
    });
}

function createSnapshot(preview)
{
    if (preview === undefined) {
        preview = false;
    }

    const snapshot = {
        name: this.state.name,
        layout: this.state.layout,
        content: cloneTemplate(getTemplate.call(this))
    };

    if (preview) {
        const renderer = this.sides.front;
        let oldgrid = false;
        //Disable Grid
        if (renderer.data.grid) {
            oldgrid = renderer.data.grid.enabled;
            renderer.data.grid.enabled = false;
        }

        //Disable Highlights
        if (renderer.graphics.highlights)
        {
            renderer.graphics.highlights.forEach((h) => {h.visible = false;});
        }
        //Disable layout guides
        if (renderer.graphics.assets) {
            renderer.graphics.assets.visible = false;
        }

        if (renderer.graphics.card) {
            //Disable resize/rotate boxes
            renderer.graphics.card.children.forEach(child => {
                if (child.box)
                {
                    child.box.visible = false;
                }
            });

            const resizedCanvas = renderer.createCanvas();
            if (resizedCanvas) {
                snapshot.preview = resizedCanvas.toDataURL("image/png");
            }
        }

        //Enable Grid
        if (renderer.data.grid) {
            renderer.data.grid.enabled = oldgrid;
        }
        //Enable Highlights
        if (renderer.graphics.highlights)
        {
            renderer.graphics.highlights.forEach((h) => {h.visible = true;});
        }
        //Enable layout guides
        if (renderer.graphics.assets) {
            renderer.graphics.assets.visible = true;
        }

        //Enable resize/rotate boxes
        if (renderer.graphics.card) {
            renderer.graphics.card.children.forEach(child => {
                if (child.box)
                {
                    child.box.visible = true;
                }
            });
        }
    }
    return snapshot;
}

function saveCurrentSnapshot()
{
    if (this.loadingSnapshot) {
        return;
    }

    let snapshot = createSnapshot.call(this, true);
    snapshot.date = new Date();

    let skip = false;
    if (this.state.snapshots.undo.length > 0) {
        let lastsnapshot = this.state.snapshots.undo[this.state.snapshots.undo.length - 1];
        if (JSON.stringify(lastsnapshot.content) === JSON.stringify(snapshot.content)) {
            // Skip if latest snapshot content is the same
            skip = true;
        } else if (lastsnapshot.date && lastsnapshot.date.getTime() > snapshot.date.getTime() - 500) {
            // Avoid creating to much snapshots per seconds
            skip = true;
            if (this.state.snapshots.undo.length > 1) {
                // Still keep the latest change. The first snapshot is the original card, to be able to go back to it.
                Object.assign(lastsnapshot, {...snapshot, date: lastsnapshot.date});
            } else {
                skip = false;
            }
        }
    }

    if (!skip) {
        if (this.state.snapshots.redo.length > 0) {
            this.state.snapshots.redo = [];
        }
        addSnapshotToHistory.call(this, this.state.snapshots.undo, snapshot);
    }

    if (this.props.onEdit) {
        this.props.onEdit(snapshot);
    }
}

function addSnapshotToHistory(history, snapshot)
{
    // Save 30 snapshots max
    if (history.length === 30) {
        history.shift();
    }
    snapshot.lastuser = this.props.t('common.you')
    history.push(snapshot);
}

export {
    undoTemplate, redoTemplate, loadSnapshot, viewHistory,
    createSnapshot ,saveCurrentSnapshot, addSnapshotToHistory
}