/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useEffect, useRef, useState } from 'react';
import { withTranslation } from "react-i18next";
import Button from 'react-bootstrap/Button';
import ButtonGroup from 'react-bootstrap/ButtonGroup';
import DesignerModal from "./DesignerModal";
import { getPhysicalGuides } from '../edit/guides';

// Room given to the card in the preview, in pixels
const VIEW_WIDTH = 480;
const VIEW_HEIGHT = 320;
const CARD_MAX_WIDTH = 340;
const CARD_MAX_HEIGHT = 240;
// ISO/IEC 7810 ID-1 (CR-80): 3.18 mm corner radius and 0.76 mm thickness, for a 85.6 mm long card
const CORNER_RATIO = 3.18 / 85.6;
const THICKNESS_RATIO = 0.76 / 85.6;
const THICKNESS_LAYERS = 4;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 2.5;
// Degrees per dragged pixel, and per animation frame when rotating automatically
const DRAG_SPEED = 0.5;
const AUTO_SPEED = 0.6;

/**
 * Size of the card in the preview, in pixels, keeping its proportions
 *
 * @param card the card size in mm, if known
 * @param image the rendered front side, otherwise
 * @param fit how much larger than the default view the view is
 */
function getCardSize(card, image, fit = 1)
{
    const width = card?.width || image?.width || 85.6;
    const height = card?.height || image?.height || 53.98;
    const scale = Math.min(CARD_MAX_WIDTH * fit / width, CARD_MAX_HEIGHT * fit / height);
    return {width: Math.round(width * scale), height: Math.round(height * scale)};
}

/**
 * Mask cutting the slot punch out of the card, as an SVG image
 */
function getSlotMask(card, slot)
{
    const r = slot.height / 2;
    const path = `M0 0H${card.width}V${card.height}H0Z`
        + `M${slot.x + r} ${slot.y}H${slot.x + slot.width - r}A${r} ${r} 0 0 1 ${slot.x + slot.width - r} ${slot.y + slot.height}`
        + `H${slot.x + r}A${r} ${r} 0 0 1 ${slot.x + r} ${slot.y}Z`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${card.width} ${card.height}" preserveAspectRatio="none">`
        + `<path fill-rule="evenodd" d="${path}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Position of a part of the card, relative to its side
 */
function toPercent(rect, card)
{
    return {
        left: `${rect.x / card.width * 100}%`,
        top: `${rect.y / card.height * 100}%`,
        width: `${rect.width / card.width * 100}%`,
        height: `${rect.height / card.height * 100}%`
    };
}

/**
 * Keep receiving the moves of the pointer while it is outside the preview
 */
function capturePointer(e, capture)
{
    try {
        if (capture) {
            e.currentTarget.setPointerCapture?.(e.pointerId);
        } else {
            e.currentTarget.releasePointerCapture?.(e.pointerId);
        }
    } catch {
        // The pointer is no longer active: nothing to capture
    }
}

/**
 * Element shown in fullscreen, if any
 */
function getFullscreenElement()
{
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isFullscreenEnabled()
{
    return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
}

function requestFullscreen(element)
{
    const request = element.requestFullscreen || element.webkitRequestFullscreen;
    return Promise.resolve(request?.call(element)).catch(() => {
        // Refused by the browser, the preview stays in the dialog
    });
}

function exitFullscreen()
{
    const exit = document.exitFullscreen || document.webkitExitFullscreen;
    return Promise.resolve(exit?.call(document)).catch(() => {
        // Already left
    });
}

function PhysicalGuides({guides, card, mmToPx}) {
    return (
        <>
            {guides.magstripe &&
                <div className="cardpreview3d-magstripe" style={toPercent(guides.magstripe, card)} />
            }
            {guides.chip &&
                <div className="cardpreview3d-chip" style={{...toPercent(guides.chip, card), borderRadius: mmToPx}}>
                    {guides.contacts.map((contact, index) => (
                        <div key={index} className="cardpreview3d-contact" style={toPercent({...contact, x: contact.x - guides.chip.x, y: contact.y - guides.chip.y}, guides.chip)} />
                    ))}
                </div>
            }
        </>
    );
}

function CardPreview3D({t, show, editor, front, back, card, assets, onClose}) {
    const [rotation, setRotation] = useState({x: -10, y: -20});
    const [zoom, setZoom] = useState(1);
    const [autoRotate, setAutoRotate] = useState(false);
    const [animated, setAnimated] = useState(false);
    const [fullscreen, setFullscreen] = useState(false);
    const [viewSize, setViewSize] = useState(null);
    const drag = useRef(null);
    const viewRef = useRef(null);
    const stageRef = useRef(null);

    // In fullscreen, the card grows with the view
    const fit = fullscreen && viewSize ? Math.max(1, Math.min(viewSize.width / VIEW_WIDTH, viewSize.height / VIEW_HEIGHT)) : 1;
    const {width, height} = getCardSize(card, front, fit);
    // Both ratios are relative to the long side of the card, whatever its orientation
    const radius = Math.max(width, height) * CORNER_RATIO;
    const thickness = Math.max(2, Math.max(width, height) * THICKNESS_RATIO);
    const frontGuides = card ? getPhysicalGuides(assets, card, 'front') : {};
    const backGuides = card ? getPhysicalGuides(assets, card, 'back') : {};
    const mmToPx = card ? width / card.width : 1;

    // Wheel listeners of React are passive: the page would scroll along with the zoom
    useEffect(() => {
        const view = viewRef.current;
        if (!view) {
            return undefined;
        }
        function onWheel(e) {
            e.preventDefault();
            setZoom(z => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z * (e.deltaY < 0 ? 1.1 : 1 / 1.1))));
        }
        view.addEventListener('wheel', onWheel, {passive: false});
        return () => view.removeEventListener('wheel', onWheel);
    }, [show]);

    useEffect(() => {
        // The stage is no longer referenced when the preview is closed
        let fullscreenStage = null;
        function onFullscreenChange() {
            const element = getFullscreenElement();
            fullscreenStage = element && element === stageRef.current ? element : null;
            setFullscreen(!!fullscreenStage);
        }
        document.addEventListener('fullscreenchange', onFullscreenChange);
        document.addEventListener('webkitfullscreenchange', onFullscreenChange);
        return () => {
            document.removeEventListener('fullscreenchange', onFullscreenChange);
            document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
            // Closing the preview leaves the fullscreen as well
            if (fullscreenStage && getFullscreenElement() === fullscreenStage) {
                exitFullscreen();
            }
        };
    }, []);

    useEffect(() => {
        const win = document.defaultView;
        if (!fullscreen || !win) {
            setViewSize(null);
            return undefined;
        }
        function onResize() {
            const view = viewRef.current;
            if (view) {
                setViewSize({width: view.clientWidth, height: view.clientHeight});
            }
        }
        onResize();
        win.addEventListener('resize', onResize);
        return () => win.removeEventListener('resize', onResize);
    }, [fullscreen]);

    useEffect(() => {
        if (!autoRotate || typeof requestAnimationFrame === 'undefined') {
            return undefined;
        }
        let frame;
        function step() {
            if (!drag.current) {
                setRotation(r => ({...r, y: r.y + AUTO_SPEED}));
            }
            frame = requestAnimationFrame(step);
        }
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [autoRotate]);

    function onPointerDown(e) {
        if (e.button !== undefined && e.button !== 0) {
            return;
        }
        drag.current = {x: e.clientX, y: e.clientY};
        setAnimated(false);
        capturePointer(e, true);
    }

    function onPointerMove(e) {
        if (!drag.current) {
            return;
        }
        const dx = e.clientX - drag.current.x;
        const dy = e.clientY - drag.current.y;
        drag.current = {x: e.clientX, y: e.clientY};
        setRotation(r => ({x: r.x - dy * DRAG_SPEED, y: r.y + dx * DRAG_SPEED}));
    }

    function onPointerUp(e) {
        drag.current = null;
        capturePointer(e, false);
    }

    function flip() {
        setAnimated(true);
        setAutoRotate(false);
        setRotation(r => ({...r, y: r.y + 180}));
    }

    function reset() {
        setAnimated(true);
        setAutoRotate(false);
        // Back to the front, by the shortest way
        setRotation(r => ({x: 0, y: Math.round(r.y / 360) * 360}));
        setZoom(1);
    }

    function toggleAutoRotate() {
        setAnimated(false);
        setAutoRotate(a => !a);
    }

    function toggleFullscreen() {
        if (fullscreen) {
            exitFullscreen();
        } else if (stageRef.current) {
            requestFullscreen(stageRef.current);
        }
    }

    const faceStyle = {width: width, height: height, borderRadius: radius};
    if (frontGuides.slot) {
        // The slot punch goes through the whole card
        const mask = getSlotMask(card, frontGuides.slot);
        Object.assign(faceStyle, {WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: '100% 100%', maskSize: '100% 100%'});
    }
    // Thin slices between both faces show the edge of the card
    const layers = [];
    for (let i = 1; i < THICKNESS_LAYERS; i++) {
        const z = thickness / 2 - i * thickness / THICKNESS_LAYERS;
        layers.push(<div key={i} className="cardpreview3d-edge" style={{...faceStyle, transform: `translateZ(${z}px)`}} />);
    }

    return (
        <DesignerModal id="cardpreview3d" show={show} editor={editor} title={t('create.preview_3d')} confirm={t('common.close')} hideCancel onClose={onClose} onSubmit={onClose}>
            <div ref={stageRef} className={'cardpreview3d-stage' + (fullscreen ? ' cardpreview3d-fullscreen' : '')}>
                <div ref={viewRef} className="cardpreview3d-view" style={fullscreen ? {perspective: 1200 * fit} : {height: VIEW_HEIGHT, maxWidth: VIEW_WIDTH}}
                    onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
                    onDoubleClick={reset}>
                    <div className={'cardpreview3d-card' + (animated ? ' cardpreview3d-animated' : '')}
                        style={{width: width, height: height, transform: `scale(${zoom}) rotateX(${rotation.x}deg) rotateY(${rotation.y}deg)`}}>
                        <div className="cardpreview3d-face cardpreview3d-front" style={{...faceStyle, transform: `translateZ(${thickness / 2}px)`}}>
                            {front?.image && <img src={front.image} alt={t('properties.front')} draggable={false} />}
                            <PhysicalGuides guides={frontGuides} card={card} mmToPx={mmToPx} />
                        </div>
                        {layers}
                        <div className="cardpreview3d-face cardpreview3d-back" style={{...faceStyle, transform: `rotateY(180deg) translateZ(${thickness / 2}px)`}}>
                            {back?.image && <img src={back.image} alt={t('properties.back')} draggable={false} />}
                            <PhysicalGuides guides={backGuides} card={card} mmToPx={mmToPx} />
                        </div>
                    </div>
                </div>
                <div className="cardpreview3d-tools">
                    <ButtonGroup size="sm">
                        <Button variant="outline-secondary" className="cardpreview3d-flip" onClick={flip}>{t('create.flip')}</Button>
                        <Button variant="outline-secondary" className="cardpreview3d-autorotate" active={autoRotate} onClick={toggleAutoRotate}>{t('create.auto_rotate')}</Button>
                        <Button variant="outline-secondary" className="cardpreview3d-reset" onClick={reset}>{t('create.reset_view')}</Button>
                        {isFullscreenEnabled() &&
                            <Button variant="outline-secondary" className="cardpreview3d-togglefullscreen" active={fullscreen} onClick={toggleFullscreen}>
                                {t(fullscreen ? 'create.exit_fullscreen' : 'create.fullscreen')}
                            </Button>
                        }
                    </ButtonGroup>
                    <div className="form-text">{t('create.preview_3d_help')}</div>
                </div>
            </div>
        </DesignerModal>
    );
}

export default withTranslation()(CardPreview3D);
