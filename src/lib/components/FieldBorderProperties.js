/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { Form } from "react-bootstrap";
import { withTranslation } from "react-i18next";
import DesignerModal from "./DesignerModal";
import ColorPicker from "./ColorPicker";
import { integerFieldProperty } from "../edit/fields";

const POSITIONS = ['center', 'inside', 'outside'];

function FieldBorderProperties({t, border, show, editor, onClose, onSubmit}) {
    const [width, setWidth] = useState(border.width ?? 0);
    const [color, setColor] = useState(border.color ?? '#000000');
    const [position, setPosition] = useState(border.position ?? 'center');
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                width: width,
                color: color,
                // Centered on the edge by default
                position: position === 'center' ? undefined : position
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`fieldborder_properties-${id}`} show={show} editor={editor} confirm={t('properties.update')} title={t('properties.prop_border')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.borderwidth')}</Form.Label>
                <Form.Control type="number" placeholder="1" min="0" max="100" value={width} onChange={e => setWidth(integerFieldProperty(e.target.value))} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.bordercolor')}</Form.Label>
                <ColorPicker color={color} onChange={setColor} />
            </Form.Group>
            <Form.Group controlId={`${id}-position`}>
                <Form.Label>{t('properties.borderposition')}</Form.Label>
                <Form.Select value={position} onChange={e => setPosition(e.target.value)}>
                    {POSITIONS.map(name => <option key={name} value={name}>{t('properties.borderposition_' + name)}</option>)}
                </Form.Select>
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(FieldBorderProperties);