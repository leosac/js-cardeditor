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

function LineProperties({t, field, show, editor, onClose, onSubmit}) {
    const [color, setColor] = useState(field.color ?? '#000000');
    const [lineWidth, setLineWidth] = useState(field.lineWidth ?? 2);
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                color: color,
                lineWidth: positiveFieldProperty(lineWidth) ?? field.lineWidth
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`line_properties-${id}`} show={show} editor={editor} title={t('properties.prop_line')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.color')}</Form.Label>
                <ColorPicker color={color} onChange={setColor} />
            </Form.Group>
            <Form.Group controlId={`${id}-linewidth`}>
                <Form.Label>{t('properties.linewidth')}</Form.Label>
                <Form.Control type="number" min="1" value={lineWidth} onChange={e => setLineWidth(e.target.value)} />
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(LineProperties);