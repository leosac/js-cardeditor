/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import $ from "jquery";
import React from "react";
import { withTranslation } from "react-i18next";
import { CardHelper } from "@leosac/cardrendering";
import {
    newCard, editCustomSize
} from '../edit/card';
import { toggleGrid } from '../edit/grid';
import {
    onCardKeyDown, onCardKeyUp, onCardPaste
} from '../edit/onEvent';
import {
    loadSnapshot, saveCurrentSnapshot, undoTemplate, redoTemplate, viewHistory
} from '../edit/history';
import {
    printCardConfirm, printCard, printTemplate, getAllNamedFields
} from '../edit/print';
import {
    finishDrawing, cancelDrawing, isDrawnByPoints
} from '../edit/polygon';
import {
    downloadTemplate, downloadImage
} from '../edit/download';
import { preview3D } from '../edit/preview';
import {
    toDPF, loadDPF
} from '../edit/xml';
import {
    getTemplate, loadTemplate, toJson, fromJson
} from '../edit/json';
import { setLayoutGuide } from '../edit/guides';
import CardSide from "./CardSide";
import PrintCard from "./PrintCard";
import CardPreview3D from "./CardPreview3D";
import History from "./History";
import DesignerModal from "./DesignerModal";
import PresetShapesMenu from "./PresetShapesMenu";
import Form from "react-bootstrap/Form";
import Alert from "react-bootstrap/Alert";
import Button from "react-bootstrap/Button";
import Container from 'react-bootstrap/Container';
import Nav from 'react-bootstrap/Nav';
import Navbar from 'react-bootstrap/Navbar';
import NavDropdown from 'react-bootstrap/NavDropdown';
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Tooltip from 'react-bootstrap/Tooltip';
import Tab from 'react-bootstrap/Tab';
import Tabs from 'react-bootstrap/Tabs';
import NavDivider from "./NavDivider"
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ThemeContext from "../ThemeContext";
import "../../css/jsCardRendering.css";

class CardDesigner extends React.Component {

    constructor(props) {
        CardDesigner.initProps(props);
        super(props);

        this.downloadTemplate = downloadTemplate.bind(this);
        this.downloadImage = downloadImage.bind(this);
        this.printTemplate = printTemplate.bind(this);
        this.printCard = printCard.bind(this);
        this.printCardConfirm = printCardConfirm.bind(this);
        this.preview3D = preview3D.bind(this);
        this.getAllNamedFields = getAllNamedFields.bind(this);
        this.onCardKeyDown = onCardKeyDown.bind(this);
        this.onCardKeyUp = onCardKeyUp.bind(this);
        this.onCardPaste = onCardPaste.bind(this);
        this.toggleGrid = toggleGrid.bind(this);
        this.newCard = newCard.bind(this);
        this.editCustomSize = editCustomSize.bind(this);
        this.loadSnapshot = loadSnapshot.bind(this);
        this.saveCurrentSnapshot = saveCurrentSnapshot.bind(this);
        this.undoTemplate = undoTemplate.bind(this);
        this.redoTemplate = redoTemplate.bind(this);
        this.viewHistory = viewHistory.bind(this);
        this.toDPF = toDPF.bind(this);
        this.loadDPF = loadDPF.bind(this);
        this.getTemplate = getTemplate.bind(this);
        this.loadTemplate = loadTemplate.bind(this);
        this.toJson = toJson.bind(this);
        this.fromJson = fromJson.bind(this);

        this.sides = {
            front: undefined,
            back: undefined
        };
           
        this.state = {
            factorytype: 'cursor',
            // Side whose shapes menu is open: it stays open while browsing its submenu
            shapesMenu: null,
            grid: {
                enabled: false,
                columns: 8,
                rows: 6,
                step: 1,
                unit: 'px',
                ruler: true,
                scale: 1
            },
            snapshots: {
                undo: [],
                redo: [],
                history: []
            },
            alerts: [],

            hasBack: false,
            activeSide: 'front',
            show_removeback: false,
            layout: {
                size: CardHelper.getLayoutSizes(this.props.enabledCardSizes)[0].value,
                orientation: 'landscape',
                width: 0,
                height: 0
            }
        }
    }

    static initProps(props) {
        //Check if "onEdit" option is a function
        if (props.onEdit && typeof props.onEdit !== "function")
        {
            console.error('JsCardRendering : onEdit option is not a function, option removed.');
            delete props.onEdit;
        }

        //Check if "onSubmit" option is a function
        if (props.onSubmit && typeof props.onSubmit !== "function")
        {
            console.error('JsCardRendering : onSubmit option is not a function, option removed.');
            delete props.onSubmit;
        }

        //Check if "onLoaded" option is a function
        if (props.onLoaded && typeof props.onLoaded !== "function")
        {
            console.error('JsCardRendering : onLoaded option is not a function, option removed.');
            delete props.onLoaded;
        }

        if (!props.formatVersion) {
            props.formatVersion = "3.0.0.0";
        }

        if (props.enableName === undefined) {
            props.enableName = true;
        }

        if (props.enableLoad === undefined) {
            props.enableLoad = true;
        }
    }

    getSides(all = false) {
        const sides = [ 'front' ];
        if ((all && this.props.allowBackSide) || this.state.hasBack) {
            sides.push('back');
        }
        return sides;
    }

    //This function check if used version is the required version
    checkFormatVersion(current, required, requireExact = false) {
        let x=current.split('.').map(e=> parseInt(e));
        let y=required.split('.').map(e=> parseInt(e));
        let z = "";

        for(let i=0;i<x.length;i++) {
            if(x[i] === y[i]) {
                z+="e";
            } else
            if(x[i] > y[i]) {
                z+="m";
            } else {
                z+="l";
            }
        }
        if (!z.match(/[l|m]/g)) {
            return 1;
        } else if (z.split('e').join('')[0] === "m") {
            if (!requireExact)
                return (1);
            else
                return (0)
        } else {
            return 0;
        }
    }

    showAlert(type, title, text) {
        this.state.alerts.push({
            type: type,
            title: title,
            text: text,
            show: true
        });
        this.setState({
            alerts: this.state.alerts
        });
    }

    changeFactory(factorytype, sideType) {
        const renderer = this.sides[sideType];
        cancelDrawing(renderer);
        if (isDrawnByPoints(factorytype)) {
            // Keep the selection handles and the keyboard focus out of the way while drawing
            renderer.features.fields.unselectField();
            $(':focus').trigger('blur');
        }
        renderer.data.fields.factorytype = factorytype;
        this.setState({
            factorytype: factorytype
        });
    }

    alignSelectedField(align, sideType) {
        this.sides[sideType].features.fields.alignSelectedField(align);
    }

    distributeSelectedField(direction, sideType) {
        this.sides[sideType].features.fields.distributeSelectedField(direction);
    }

    showCustomSize() {
        if (this.state.layout.size === "custom")
            return (true);
        return (false);
    }

    getCustomSize(axe) {
        if (axe === "x")
            return (this.state.layout.width);
        else
            return (this.state.layout.height);
    }

    showMessageInvalidFormatVersion(current) {
        if (!current || current !== "0.0.0.0")
            return (false);
        else
            return (true);
    }
    
    addDraggableField(target, side) {
        const field = $(target).closest(".draggableField");
        this.addFieldBtn(field, side);
    }

    addFieldBtn(target, sideType)
    {
        let field = this.sides[sideType].features.fields.createField({
            type: 'label',
            name: target.attr("data-name"),
            useMacros: false,
            value: target.attr("data-defaultValue") ? target.attr("data-defaultValue") : target.attr("data-name"),
            color: 0x000000,
            colorFill: -1,
            fontFamily: 'Verdana',
            fontSize: '12pt',
            fontStyle: 'Normal',
            align: 'TopLeft',
            scaleFont: false,
            autoSize: true,
            wordBreak: false,
            maxLength: 0,
            border: {
                width: 0,
                color: 0x000000,
            },
            width: 46,
            height: 18,
            x: $("#carddesign_" + sideType).width() / 2,
            y: $("#carddesign_" + sideType).height() / 2,
            zIndex: 0,
            rotation: 0,
        });
        field.droppableId = target.attr("data-id");
        target.hide();
        this.addFieldToCard(field, sideType);
        this.saveCurrentSnapshot();
    }

    loadFile(ev) {
        const file = ev.files[0];
        //Prevent error when a template is loaded, selecting 'load from...' and 'cancel' during selection
        if (!file)
            return;

        const reader = new FileReader();
        reader.onload = (e) => {
            if (file.name && file.name.split('.').pop() === "dpf") {
                const xmldoc = $.parseXML(e.target.result);
                let $xml = $(xmldoc);
                this.loadDPF($xml);
            } else {
                this.fromJson(e.target.result);
            }
        };
        reader.onerror = (e) => {
            alert("Error reading file.");
        };
        reader.readAsText(file, "UTF-8");
    }

    changeName(name) {
        this.setState({
            name: name
        })
    }

    changeLayoutOrientation(orientation) {
        this.changeLayout({
            orientation: orientation
        });
    }

    changeLayoutSize(size) {
        this.changeLayout({
            size: size
        });
    }

    /**
     * Show or hide a layout guide, on both sides
     */
    toggleLayoutGuide(guide) {
        const assets = this.state.layout.assets;
        this.changeLayout({
            assets: setLayoutGuide(assets, guide, !assets?.[guide])
        });
    }

    changeLayout(layout, callback = undefined) {
        const newlayout = {
            ...this.state.layout,
            ...layout
        };
        
        this.setState({
            layout: newlayout
        }, callback);
        
        this.updateRenderersLayout(newlayout);
    }

    selectSideTab(key) {
        if (isDrawnByPoints(this.state.factorytype)) {
            this.changeFactory('cursor', this.state.activeSide);
        }
        if (key === 'add_back') {
            this.changeHasBack(true);
            this.setState({ activeSide: 'back' });
        } else {
            this.setState({ activeSide: key });
        }
    }

    removeBackSide() {
        const back = this.sides.back;
        const tpl = (back && back.graphics && back.graphics.card) ? back.getTemplate() : undefined;
        const hasContent = tpl && ((tpl.fields && tpl.fields.length > 0) || (tpl.background && tpl.background.picture));
        if (hasContent) {
            this.setState({ show_removeback: true });
        } else {
            this.confirmRemoveBackSide();
        }
    }

    confirmRemoveBackSide() {
        this.setState({ show_removeback: false });
        // Snapshot once the back side is excluded from the template, so undo can restore it
        this.changeHasBack(false, () => this.saveCurrentSnapshot());
    }

    changeHasBack(hasBack, callback = undefined) {
        const newstate = { hasBack: hasBack };
        if (!hasBack) {
            // Never leave the hidden back tab selected
            newstate.activeSide = 'front';
        }
        this.setState(newstate, async () => {
            if (callback) {
                callback();
            }
            const back = this.sides.back;
            if (!hasBack || !back) {
                return;
            }
            // Only build the back side, the front one is left untouched
            if (back.graphics && back.graphics.stage) {
                // Back side was enabled before: keep its previous content
                await this.refreshSide('back', false);
            } else {
                await back.createCardStage(this.state.layout, undefined, false);
            }
            // (Re)start rendering loops, the back side one may not be running yet
            this.animate();
        });
    }

    async updateRenderersLayout(layout = undefined) {
        if (!layout) {
            layout = this.state.layout;
        }
        await Promise.all(this.getSides(true).map(async sideType => {
            const renderer = this.sides[sideType];
            if (renderer) {
                // Keep current content (fields, background) when rebuilding the stage
                const tpl = (renderer.graphics && renderer.graphics.stage) ? renderer.getTemplate() : undefined;
                await renderer.createCardStage(layout, tpl, false);
            }
        }));
        // (Re)start rendering loops, the back side one may not be running yet
        this.animate();
    }

    /**
     * Rebuild a side stage keeping its current content, to fit its container size.
     */
    refreshSide(sideType, resize = true) {
        const renderer = this.sides[sideType];
        if (renderer && renderer.graphics && renderer.graphics.stage) {
            const sidetpl = renderer.getTemplate();
            return renderer.createCardStage(this.state.layout, sidetpl, resize);
        }
        return Promise.resolve();
    }

    enterModal() {
        //Disable keyblinds
        this.getSides().map(async sideType => {
            const renderer = this.sides[sideType];
            renderer.data.preventkeystroke = true;
        });
    }

    leaveModal() {
        //Activate keyblinds
        //Disable keyblinds
        this.getSides().map(async sideType => {
            const renderer = this.sides[sideType];
            renderer.data.preventkeystroke = false;
        });
    }

    animate() {
        let renderers = [];
        this.getSides.call(this, true).forEach(sideType => {
            const renderer = this.sides[sideType];
            if (renderer) {
                renderers.push(renderer);
            }
        });
        this.animateSides(renderers);
    }

    animateSides(renderers) {
        renderers.forEach(renderer => {
            renderer.animate();
        });
    }

    onUndoRedoKeyDown(event) {
        if (!(event.ctrlKey || event.metaKey) || event.altKey) {
            return;
        }
        const key = (event.key || '').toLowerCase();
        const isUndo = key === 'z' && !event.shiftKey;
        const isRedo = key === 'y' || (key === 'z' && event.shiftKey);
        if (!isUndo && !isRedo) {
            return;
        }
        // Keep native undo/redo in text inputs and ignore keys while a modal is open
        const target = event.target;
        if (target && (target.isContentEditable || $(target).is('input, textarea, select'))) {
            return;
        }
        if (!this.sides.front || this.sides.front.data.preventkeystroke || this.loadingSnapshot) {
            return;
        }

        event.preventDefault();
        if (isUndo) {
            this.undoTemplate();
        } else {
            this.redoTemplate();
        }
    }

    /**
     * Keys handled while drawing a free shape: Enter to close it, Escape to cancel it.
     */
    onDrawingKeyDown(event, sideType) {
        const renderer = this.sides[sideType];
        if (!renderer || !isDrawnByPoints(renderer.data.fields.factorytype) || renderer.data.preventkeystroke) {
            return;
        }
        if ($(event.target).is('input, textarea, select')) {
            return;
        }

        if (event.key === 'Enter') {
            // Do not activate the focused element, such as the menu entry used to start drawing
            event.preventDefault();
            finishDrawing(renderer);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            this.changeFactory('cursor', sideType);
        }
    }

    componentDidMount() {
        $(document).on('keydown', (event) =>
        {
            this.onUndoRedoKeyDown(event);
            this.getSides.call(this).forEach(sideType => {
                this.onDrawingKeyDown(event, sideType);
                this.onCardKeyDown(event, this.sides[sideType]);
            });
        });
        $(document).on('keyup', (event) =>
        {
            this.getSides.call(this).forEach(sideType => {
                this.onCardKeyUp(event, this.sides[sideType]);
            });
        });
        $(document).on('paste', (event) =>
        {
            this.getSides.call(this).forEach(sideType => {
                this.onCardPaste(event, this.sides[sideType]);
            });
        });

        this.newCard({size: CardHelper.getLayoutSizes(this.props.enabledCardSizes)[0].value}).then(() => {
            this.animate();
            if (this.props.content !== undefined)
            {
                //TODO Make all functions related async
                this.fromJson(this.props.content);
                setTimeout(() => {
                    this.saveCurrentSnapshot();
                }, 2500);
            }
            else
            {
                this.saveCurrentSnapshot();
            }
        
            //On Window Resize
            $(window).on('resize', (e) => {
                this.getSides().forEach((sideType) => {
                    this.refreshSide(sideType);
                });
            });

            if (this.props.onLoaded) {
                this.props.onLoaded(this);
            }
        });

        let dropEventFonction = (event, ui, sideType) => {
            const renderer = this.sides[sideType];
            let field = renderer.features.fields.createField({
                type: 'label',
                name: ui.draggable.attr("data-name"),
                useMacros: false,
                value: ui.draggable.attr("data-defaultValue") ? ui.draggable.attr("data-defaultValue") : ui.draggable.attr("data-name"),
                color: 0x000000,
                colorFill: -1,
                fontFamily: 'Verdana',
                fontSize: '12pt',
                fontStyle: 'Normal',
                align: 'TopLeft',
                borderWidth: 0,
                borderColor: 0x000000,
                scaleFont: false,
                autoSize: true,
                wordBreak: false,
                maxLength: 0,
                width: 46,
                height: 18,
                x: event.offsetX,
                y: event.offsetY,
                zIndex: 0,
                rotation: 0,
            });
            field.droppableId = ui.draggable.attr("data-id");
            ui.draggable.hide();

            renderer.features.fields.addFieldToCard(field);
            renderer.handleOnChange();
        };

        $("#carddesign_draggableFields").find(".draggableField").draggable({
            helper: "clone",
            revert: true
        });

        $("#carddesign_front").droppable({
            tolerance: "pointer",
            drop: function(event, ui){
                dropEventFonction(event, ui, "front");
            }
        });
        $("#carddesign_back").droppable({
            tolerance: "pointer",
            drop: function(event, ui){
                dropEventFonction(event, ui, "back");
            }
        });
    }

    render() {
        const { t, theme } = this.props;
        if (theme !== 'light' && theme !== 'dark') {
            throw new Error('CardDesigner: theme must be "light" or "dark".');
        }
        return (
            <ThemeContext.Provider value={theme}>
            <div className="cardeditor-theme" data-bs-theme={theme}>
                {this.showMessageInvalidFormatVersion(this.props.formatVersion) &&
                    <div id="invalidFormatVersion" className="alert alert-danger alert-dismissible" role="alert">
                        {t('create.invalidFormatVersion')}
                        <button type="button" className="close" data-dismiss="alert" aria-label="Close">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                }
                <form id="cardDesigner">
                    <div>
                        {this.state.alerts.map((alert, index) => {
                            return (
                                <Alert key={index} show={alert.show} variant={alert.type} onClose={() => alert.show = false} dismissible>
                                    <Alert.Heading>{alert.title}</Alert.Heading>
                                    <p>
                                        {alert.text}
                                    </p>
                                </Alert>
                            )
                        })}
                    </div>
                    {this.props.enableName &&
                        <div className="row">
                            <OverlayTrigger placement="right" overlay={<Tooltip data-bs-theme={theme}>{t('create.name_help')}</Tooltip>}>
                                <Form.Group className="col-md-12">
                                    <Form.Label>{t('create.name')}</Form.Label>
                                    <Form.Control type="text" placeholder={t('create.name_default')} value={this.state.name ?? ''} onChange={e => this.changeName(e.target.value)} />
                                </Form.Group>
                            </OverlayTrigger>
                        </div>
                    }
            
                    <div className="row">
                        <Form.Group className="col-md-12">
                            <Form.Label>{t('create.orientation')}</Form.Label>
                            <Form.Control as="select" value={this.state.layout.orientation} onChange={e => this.changeLayoutOrientation(e.target.value)}>
                                <option value='landscape'>{t('create.orientation_landscape')}</option>
                                <option value='portrait'>{t('create.orientation_portrait')}</option>
                            </Form.Control>
                        </Form.Group>
                    </div>

                    <div className="row">
                        <Form.Group className="col-md-12">
                            <Form.Label>{t('common.ratio')}</Form.Label>
                            <Form.Control as="select" className="form-control field_type_selector" value={this.state.layout.size} onChange={e => this.changeLayoutSize(e.target.value)}>
                                {CardHelper.getLayoutSizes(this.props.enabledCardSizes).map(layout => {
                                    return(
                                        <option key={layout.value} value={layout.value}>
                                            {layout.label}
                                        </option>
                                    )
                                })}
                            </Form.Control>
                        </Form.Group>
                    </div>

                    {(this.props.enableLoad || this.props.enableDownload || this.props.enablePrint || this.showCustomSize()) &&
                        <Navbar bg={theme} expand="lg">
                            <Container>
                                <Navbar.Collapse id="wdcbtns">
                                    <Nav className="me-auto">
                                        {this.props.enableLoad &&
                                            <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "fa-file"]} /> {t('create.new')}</span>)}>
                                                {CardHelper.getLayoutSizes(this.props.enabledCardSizes).map(size => {
                                                    return (
                                                        <NavDropdown.Item key={size.value} href={'#new_' + size.value} onClick={() => this.newCard({size: size.value})}>{size.textv}{t(size.text)}</NavDropdown.Item>
                                                    )
                                                })}
                                            </NavDropdown>
                                        }
                                        {this.props.enableLoad &&
                                            <Nav.Link href="#load_file" onClick={() => $('#load_file').trigger('click')} id="load_file_link">
                                                <FontAwesomeIcon icon={["fas", "fa-cloud-upload-alt"]} /> {t('create.loadfile')}
                                                <input type="file" id="load_file" accept=".json,.dpf" onChange={(e) => this.loadFile(e.target)} style={{display: 'none'}} />
                                            </Nav.Link>
                                        }
                                        {this.checkFormatVersion(this.props.formatVersion, "3.0.0.0", false) && this.showCustomSize() &&
                                            <Nav.Link href="#">
                                                {t('properties.width')} <input id="templateSizeX" type="number" min="0" max="500" maxLength="4" value={this.getCustomSize('x')} onChange={e => this.editCustomSize('x', Number(e.target.value))} />
                                                {t('properties.height')} <input id="templateSizeY" type="number" min="0" max="500" maxLength="4" value={this.getCustomSize('y')} onChange={e => this.editCustomSize('y', Number(e.target.value))} />
                                            </Nav.Link>
                                        }
                                        <NavDivider />
                                        {this.props.enableDownload &&
                                            <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "cloud-download-alt"]} /> {t('create.download')}</span>)}>
                                                <NavDropdown.Item href="#download_template" onClick={() => this.downloadTemplate()}>{t('create.download_template')}</NavDropdown.Item>
                                                <NavDropdown.Item href="#download_image" onClick={() => this.downloadImage()}>{t('create.download_image')}</NavDropdown.Item>
                                            </NavDropdown>
                                        }
                                        {this.props.enablePrint &&
                                            <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "fa-print"]} /> {t('create.print')}</span>)}>
                                                <NavDropdown.Item href="#print_template" onClick={() => this.printTemplate()}>{t('create.print_template')}</NavDropdown.Item>
                                                <NavDropdown.Item href="#print_card" onClick={() => this.printCard()}>{t('create.print_card')}</NavDropdown.Item>
                                            </NavDropdown>
                                        }
                                    </Nav>
                                </Navbar.Collapse>
                            </Container>
                        </Navbar>
                    }
                    <Tabs activeKey={this.state.activeSide} onSelect={key => this.selectSideTab(key)}>
                        {this.getSides(true).map((sideType, sideIndex) => {
                            // The back tab stays mounted (its canvas is bound to the renderer) but is hidden when disabled
                            return (
                                <Tab key={sideType} eventKey={sideType} title={t('properties.' + sideType)} tabClassName={(sideIndex > 0 && !this.state.hasBack) ? 'd-none' : undefined} onEntered={() => this.refreshSide(sideType)}>
                                    <Navbar bg={theme} expand="lg">
                                        <Container>
                                            <Navbar.Collapse id={sideType + '_wdcbtns'}>
                                                <Nav className="me-auto">
                                                    <Nav.Link id={sideType + '_factory_cursor'} href="#cursor" onClick={() => this.changeFactory('cursor', sideType)} active={this.state.factorytype === 'cursor'}>
                                                        <FontAwesomeIcon icon={["fas", "fa-mouse-pointer"]} /> {t('create.cursor')}
                                                    </Nav.Link>
                                                    <Nav.Link id={sideType + '_factory_label'} href="#label" onClick={() => this.changeFactory('label', sideType)} active={this.state.factorytype === 'label'}>
                                                        <FontAwesomeIcon icon={["fas", "fa-font"]} /> {t('create.label')}
                                                    </Nav.Link>
                                                    <Nav.Link id={sideType + '_factory_picture'} href="#picture" onClick={() => this.changeFactory('picture', sideType)} active={this.state.factorytype === 'picture'}>
                                                        <FontAwesomeIcon icon={["fas", "fa-images"]} /> {t('create.picture')}
                                                    </Nav.Link>
                                                    <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "fa-shapes"]} /> {t('common.shapes')}</span>)} show={this.state.shapesMenu === sideType} onToggle={open => this.setState({shapesMenu: open ? sideType : null})}>
                                                        <NavDropdown.Item id={sideType + '_factory_rectangle'} href="#barcode" onClick={() => this.changeFactory('rectangle', sideType)}  active={this.state.factorytype === 'rectangle'}><div style={{display: 'inline-block', backgroundColor: '#777', width: '1em', height: '1em', verticalAlign: 'middle'}}></div> {t('create.rectangle')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_circle'} href="#qrcode" onClick={() => this.changeFactory('circle', sideType)} active={this.state.factorytype === 'circle'}><div style={{display: 'inline-block', backgroundColor: '#777', width: '1em', height: '1em', verticalAlign: 'middle', WebkitBorderRadius: '100px', MozBorderRadius: '0.5em', OBorderRadius: '0.5em', borderRadius: '0.5em'}}></div> {t('create.circle')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_triangle'} href="#datamatrix" onClick={() => this.changeFactory('triangle', sideType)} active={this.state.factorytype === 'triangle'}><div style={{display: 'inline-block', width: 0, height: 0, borderLeft: '0.5em solid transparent', borderRight: '0.5em solid transparent', borderBottom: '1em solid #777', verticalAlign: 'middle' }}></div> {t('create.triangle')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_polygon'} href="#polygon" onClick={() => this.changeFactory('polygon', sideType)} active={this.state.factorytype === 'polygon'}><FontAwesomeIcon icon={["fas", "fa-draw-polygon"]} /> {t('create.polygon')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_line'} href="#line" onClick={() => this.changeFactory('line', sideType)} active={this.state.factorytype === 'line'}><FontAwesomeIcon icon={["fas", "fa-slash"]} /> {t('create.line')}</NavDropdown.Item>
                                                        <NavDropdown.Divider />
                                                        <PresetShapesMenu id={sideType + '_factory_preset'} factorytype={this.state.factorytype} onSelect={factorytype => { this.changeFactory(factorytype, sideType); this.setState({shapesMenu: null}); }} />
                                                    </NavDropdown>
                                                    <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "fa-barcode"]} /> {t('common.codes')}</span>)}>
                                                        <NavDropdown.Item id={sideType + '_factory_barcode'} href="#barcode" onClick={() => this.changeFactory('barcode', sideType)}  active={this.state.factorytype === 'barcode'}><FontAwesomeIcon icon={["fas", "fa-barcode"]} /> {t('create.barcode')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_qrcode'} href="#qrcode" onClick={() => this.changeFactory('qrcode', sideType)} active={this.state.factorytype === 'qrcode'}><FontAwesomeIcon icon={["fas", "fa-qrcode"]} /> {t('create.qrcode')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_datamatrix'} href="#datamatrix" onClick={() => this.changeFactory('datamatrix', sideType)} active={this.state.factorytype === 'datamatrix'}><FontAwesomeIcon icon={["fas", "fa-qrcode"]} /> {t('create.datamatrix')}</NavDropdown.Item>
                                                        <NavDropdown.Item id={sideType + '_factory_pdf417'} href="#pdf417" onClick={() => this.changeFactory('pdf417', sideType)} active={this.state.factorytype === 'pdf417'}><FontAwesomeIcon icon={["fas", "fa-barcode"]} /> {t('create.pdf417')}</NavDropdown.Item>
                                                    </NavDropdown>
                            
                                                    {this.props.enableUnprintable &&
                                                        <NavDropdown title={(<span><FontAwesomeIcon icon={["fas", "fa-plus-circle"]} /> {t('common.unprintable')}</span>)}>
                                                            <NavDropdown.Item id={sideType + '_factory_fingerprint'} href="#fingerprint" onClick={() => this.changeFactory('fingerprint', sideType)}><FontAwesomeIcon icon={["fas", "fa-thumbs-up"]} /> {t('create.fingerprint')}</NavDropdown.Item>
                                                        </NavDropdown>
                                                    }

                                                    <NavDropdown title={t('create.align')}>
                                                        <NavDropdown.Item href="#align_left" onClick={() => this.alignSelectedField('left', sideType)}><FontAwesomeIcon icon={["fas", "fa-align-left"]} /> {t('create.align_left')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#align_right" onClick={() => this.alignSelectedField('right', sideType)}><FontAwesomeIcon icon={["fas", "fa-align-right"]} /> {t('create.align_right')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#align_top" onClick={() => this.alignSelectedField('top', sideType)}><FontAwesomeIcon icon={["fas", "fa-arrow-up"]} /> {t('create.align_top')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#align_bottom" onClick={() => this.alignSelectedField('bottom', sideType)}><FontAwesomeIcon icon={["fas", "fa-arrow-down"]} /> {t('create.align_bottom')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#align_vertical" onClick={() => this.alignSelectedField('vertical', sideType)}><FontAwesomeIcon icon={["fas", "fa-grip-lines-vertical"]} /> {t('create.align_vertical')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#align_horizontal" onClick={() => this.alignSelectedField('horizontal', sideType)}><FontAwesomeIcon icon={["fas", "fa-grip-lines"]} /> {t('create.align_horizontal')}</NavDropdown.Item>
                                                        <NavDropdown.Divider />
                                                        <NavDropdown.Item href="#distribute_horizontal" onClick={() => this.distributeSelectedField('horizontal', sideType)}><FontAwesomeIcon icon={["fas", "fa-arrows-left-right"]} /> {t('create.distribute_horizontal')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#distribute_vertical" onClick={() => this.distributeSelectedField('vertical', sideType)}><FontAwesomeIcon icon={["fas", "fa-arrows-up-down"]} /> {t('create.distribute_vertical')}</NavDropdown.Item>
                                                        <NavDropdown.Item href="#grid" onClick={() => this.toggleGrid(sideType)}><FontAwesomeIcon icon={["fas", "fa-border-all"]} /> {t('create.grid')}</NavDropdown.Item>
                                                    </NavDropdown>
                                                </Nav>
                                                {sideType === 'back' &&
                                                    <Nav className="ms-auto">
                                                        <Nav.Link id="remove_back_side" href="#remove_back" onClick={() => this.removeBackSide()}>
                                                            <FontAwesomeIcon icon={["fas", "fa-trash"]} /> {t('properties.remove_back')}
                                                        </Nav.Link>
                                                    </Nav>
                                                }
                                            </Navbar.Collapse>
                                        </Container>
                                    </Navbar>
                                    {isDrawnByPoints(this.state.factorytype) &&
                                        <p className="text-center text-muted">{t('create.' + this.state.factorytype + '_help')}</p>
                                    }
                        
                                    <div className="row">
                                        <div className="col-md-12 text-center cardside-area">
                                            {this.props.enablePreview3D &&
                                                <OverlayTrigger placement="left" overlay={<Tooltip data-bs-theme={theme}>{t('create.preview_3d')}</Tooltip>}>
                                                    <Button id={sideType + '_preview_3d'} variant="outline-secondary" size="sm" className="cardside-preview3d" aria-label={t('create.preview_3d')} onClick={() => this.preview3D()}>
                                                        <FontAwesomeIcon icon={["fas", "cube"]} />
                                                    </Button>
                                                </OverlayTrigger>
                                            }
                                            <CardSide sideType={sideType} editor={this} fieldlist={this.props.fieldlist} fieldPicker={this.props.fieldPicker} />
                                        </div>
                                    </div>
                                </Tab>
                            )
                        })}
                        {this.props.allowBackSide && !this.state.hasBack &&
                            <Tab eventKey="add_back" title={<span><FontAwesomeIcon icon={["fas", "fa-plus"]} /> {t('properties.add_back')}</span>}></Tab>
                        }
                    </Tabs>
                    
                    {this.props.onSubmit &&
                        <div className="text-right edit-create-button-template">
                            {this.props.create
                                ? <button type="submit" className="btn btn-lg btn-success" onClick={this.props.onSubmit}>{t('common.create')}</button>
                                : <button id="print_submit" type="submit" className="btn btn-lg btn-success" onClick={this.props.onSubmit}>{t('common.validate')}</button>
                            }
                        </div>
                    }

                    {this.props.draggableFields &&
                        <div id="carddesign_draggableFields">
                            <hr />
                            <p className="h5">{t('dragdropfields.title')}</p>
                            <div className="table-responsive">
                                <table className="table">
                                    <thead>
                                        <tr>
                                            <th scope="col">
                                                <span></span>
                                            </th>
                                            <th scope="col">
                                                {t('properties.front')}
                                            </th>
                                            <th scope="col" style={{display: this.state.hasBack ? '' : 'none'}}>
                                                {t('properties.back')}
                                            </th>
                                            <th scope="col">
                                                {t('common.name')}
                                            </th>
                                            <th scope="col">
                                                {t('dragdropfields.default_value')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {this.props.draggableFields.map((field, index) => {
                                            return (
                                                <tr key={field.name} className="draggableField" data-name={field.name} data-type={field.type} data-defaultValue={field.default_value} data-id={index}>
                                                    <td className="">
                                                        <i className="fas fa-th"></i>
                                                    </td>
                                                    <td className="">
                                                        <i className="fas fa-plus-square draggableFieldAddFront" onClick={e => this.addDraggableField(e.target, 'front')}></i>
                                                    </td>
                                                    <td className="" style={{display: this.state.hasBack ? 'block' : 'none'}}>
                                                        <i className="fas fa-plus-square draggableFieldAddBack" onClick={e => this.addDraggableField(e.target, 'back')}></i>
                                                    </td>
                                                    <td className="">
                                                        {field.name}
                                                    </td>
                                                    <td className="">
                                                        {field.default_value}
                                                    </td>
                                                </tr>
                                            )
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    }
                </form>
                {this.state.show_printcard &&
                    <PrintCard show={this.state.show_printcard} editor={this} fields={this.getAllNamedFields()} onClose={() => this.setState({show_printcard: false})} onSubmit={this.printCardConfirm} />                            
                }
                {this.state.show_preview3d &&
                    <CardPreview3D show={this.state.show_preview3d} editor={this} front={this.state.preview3d?.front} back={this.state.preview3d?.back} card={this.state.preview3d?.card} assets={this.state.preview3d?.assets} onClose={() => this.setState({show_preview3d: false, preview3d: undefined})} />
                }
                <DesignerModal show={this.state.show_removeback} editor={this} title={t('properties.remove_back')} confirm={t('common.remove')} onClose={() => this.setState({show_removeback: false})} onSubmit={() => this.confirmRemoveBackSide()}>
                    <p>{t('properties.remove_back_confirm')}</p>
                </DesignerModal>
                <History show={this.state.show_history} editor={this} snapshots={this.state.snapshots.history} onClose={() => this.setState({show_history: false})} onSubmit={this.loadSnapshot} />
            </div>
            </ThemeContext.Provider>
        );
    }
}

CardDesigner.defaultProps = {
    theme: 'light',
    formatVersion: '3.0.0.0',
    lang: 'en',
    enabledCardSizes: {
        cr80: true,
        res_4to3: true,
        res_3to2 : true,
        res_8to5: true,
        res_5to3: true,
        res_16to9 : true,
        custom: true
    },
    enabledLayoutGuides: {
        safetyarea: true,
        contactchip: true,
        magstripe_5to16: true,
        magstripe_1to2: true,
        luggagetagslot: true
    },
    fieldlist: [
        { name: 'FirstName', type: 'label' },
        { name: 'LastName', type: 'label' },
        { name: 'Company', type: 'label' },
        { name: 'JobTitle', type: 'label' },
        { name: 'CardNumber', type: 'label' },
        { name: 'Photo', type: 'picture' }
    ],
    enableUnprintable: false,
    enableName: true,
    enableLoad: true,
    enablePreview3D: true,
    allowBackSide: false,
    onSubmit: undefined,
    onLoaded: undefined
}

export default withTranslation()(CardDesigner);