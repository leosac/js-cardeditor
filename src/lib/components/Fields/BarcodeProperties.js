/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import Form from 'react-bootstrap/Form';
import { CardHelper } from "@leosac/cardrendering";
import DesignerModal from "../DesignerModal";
import ColorPicker from "../ColorPicker";
import { positiveFieldProperty } from "../../edit/fields";

function BarcodeProperties({t, field, show, editor, onClose, onSubmit}) {
    const [value, setValue] = useState(field.value);
    const [color, setColor] = useState(field.color);
    const [fontFamily, setFontFamily] = useState(field.fontFamily);
    const [showText, setShowText] = useState(field.showText ?? false);
    const [textSize, setTextSize] = useState(field.textSize ?? 10);
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                value: value,
                color: color,
                fontFamily: fontFamily,
                showText: showText || undefined,
                textSize: showText ? positiveFieldProperty(textSize) : undefined
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`barcode_properties-${id}`} show={show} editor={editor} title={t('properties.prop_barcode')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.value')}</Form.Label>
                <Form.Control type="text" placeholder="Text" value={value} onChange={e => setValue(e.target.value)} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.color')}</Form.Label>
                <ColorPicker color={color} onChangeComplete={setColor} />
            </Form.Group>
            <Form.Group>
                <Form.Label>{t('properties.fontfamily')}</Form.Label>
                <Form.Control as="select" value={fontFamily} onChange={e => setFontFamily(e.target.value)}>
                    {CardHelper.getBarcodes().map((barcode) => {
                        return (
                            <option key={barcode.code} value={barcode.code}>{barcode.name}</option>
                        )
                    })}
                </Form.Control>
            </Form.Group>
            <Form.Group controlId={`${id}-showtext`}>
                <Form.Check type="checkbox" label={t('properties.showtext')} checked={showText} onChange={e => setShowText(e.target.checked)} />
            </Form.Group>
            {showText &&
                <Form.Group controlId={`${id}-textsize`}>
                    <Form.Label>{t('properties.textsize')}</Form.Label>
                    <Form.Control type="number" min="1" value={textSize} onChange={e => setTextSize(e.target.value)} />
                </Form.Group>
            }
        </DesignerModal>
    );
}

export default withTranslation()(BarcodeProperties);