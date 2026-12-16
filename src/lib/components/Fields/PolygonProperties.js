/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import {  useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import Form from 'react-bootstrap/Form';
import DesignerModal from "../DesignerModal";
import ColorPicker from "../ColorPicker";

function PolygonProperties({t, field, show, editor, onClose, onSubmit}) {
    const [color, setColor] = useState(field.color ?? '#000000');
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                color: color
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`polygon_properties-${id}`} show={show} editor={editor} title={t('properties.prop_polygon')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.color')}</Form.Label>
                <ColorPicker color={color} onChange={setColor} />
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(PolygonProperties);