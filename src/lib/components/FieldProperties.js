/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useContext, useId, useState } from 'react';
import { Form } from "react-bootstrap";
import { withTranslation } from "react-i18next";
import DesignerModal from "./DesignerModal";
import OverlayTrigger from 'react-bootstrap/OverlayTrigger';
import Tooltip from 'react-bootstrap/Tooltip';
import { integerFieldProperty, floatFieldProperty } from "../edit/fields";
import ThemeContext from "../ThemeContext";

function FieldProperties({t, field, show, editor, onClose, onSubmit}) {
    const theme = useContext(ThemeContext);
    const [name, setName] = useState(field.name);
    const [height, setHeight] = useState(field.height);
    const [width, setWidth] = useState(field.width);
    const [x, setX] = useState(field.x);
    const [y, setY] = useState(field.y);
    const [zIndex, setZIndex] = useState(field.zIndex);
    const [rotation, setRotation] = useState(field.rotation);
    const [useMacros, setUseMacros] = useState(field.useMacros);
    const [opacity, setOpacity] = useState(Math.round((field.opacity ?? 1) * 100));
    const id = useId();

    function modalSubmit() {
        const percent = Math.min(Math.max(parseFloat(opacity), 0), 100);
        if (onSubmit) {
            onSubmit({
                name: name,
                height: height,
                width: width,
                x: x,
                y: y,
                zIndex: zIndex,
                rotation: rotation,
                useMacros: useMacros,
                opacity: percent < 100 ? percent / 100 : undefined
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`field_properties-${id}`} show={show} editor={editor} confirm={t('properties.update')} title={t('properties.prop_internal')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.name')}</Form.Label>
                <Form.Control type="text" placeholder="Name" value={name ?? ''} onChange={e => setName(e.target.value)} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.height')}</Form.Label>
                <Form.Control type="number" placeholder="0" value={height} disabled={!!field.locked} onChange={e => setHeight(floatFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.width')}</Form.Label>
                <Form.Control type="number" placeholder="0" value={width} disabled={!!field.locked} onChange={e => setWidth(floatFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.x')}</Form.Label>
                <Form.Control type="number" placeholder="0" value={x} disabled={!!field.locked} onChange={e => setX(floatFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.y')}</Form.Label>
                <Form.Control type="number" placeholder="0" value={y} disabled={!!field.locked} onChange={e => setY(floatFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.z')}</Form.Label>
                <Form.Control type="number" placeholder="0" value={zIndex} onChange={e => setZIndex(integerFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.rotation')}</Form.Label>
                <Form.Control type="number" placeholder="0" max="360" min="-360" value={rotation} disabled={!!field.locked} onChange={e => setRotation(floatFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group controlId={`${id}-opacity`}>
                <Form.Label>{t('properties.opacity')}</Form.Label>
                <Form.Control type="number" min="0" max="100" value={opacity} onChange={e => setOpacity(e.target.value)} />
            </Form.Group>
            <Form.Group>
            <Form.Check type="checkbox" checked={useMacros} disabled={!!field.content} onChange={e => setUseMacros(e.target.checked)} />
                <OverlayTrigger placement="right" overlay={<Tooltip data-bs-theme={theme} className="macros-tooltip">{t('macros.tooltip')}</Tooltip>}>
                    <Form.Check.Label>
                        {t('properties.usemacros')}
                    </Form.Check.Label>
                </OverlayTrigger>
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(FieldProperties);