/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import Form from 'react-bootstrap/Form';
import DesignerModal from "../DesignerModal";
import ColorPicker from "../ColorPicker";
import { positiveFieldProperty } from "../../edit/fields";

function RectangleProperties({t, field, show, editor, onClose, onSubmit}) {
    const [color, setColor] = useState(field.color ?? '#000000');
    const [cornerRadius, setCornerRadius] = useState(field.cornerRadius ?? 0);
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                color: color,
                cornerRadius: positiveFieldProperty(cornerRadius)
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`rectangle_properties-${id}`} show={show} editor={editor} title={t('properties.prop_rectangle')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.color')}</Form.Label>
                <ColorPicker color={color} onChange={setColor} />
            </Form.Group>
            <Form.Group controlId={`${id}-cornerradius`}>
                <Form.Label>{t('properties.cornerradius')}</Form.Label>
                <Form.Control type="number" min="0" value={cornerRadius} onChange={e => setCornerRadius(e.target.value)} />
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(RectangleProperties);