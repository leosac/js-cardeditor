/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import Form from 'react-bootstrap/Form';
import DesignerModal from "../DesignerModal";
import ImageEditor from "../ImageEditor";
import { positiveFieldProperty } from "../../edit/fields";

const FITS = ['stretch', 'cover', 'contain', 'scale'];
const SHAPES = ['rectangle', 'rounded', 'ellipse'];

function PictureProperties({t, field, show, editor, onClose, onSubmit}) {
    const [value, setValue] = useState(field.value);
    const [fit, setFit] = useState(field.fit ?? 'stretch');
    const [shape, setShape] = useState(field.shape ?? 'rectangle');
    const [cornerRadius, setCornerRadius] = useState(field.cornerRadius ?? 10);
    const [keepFieldSize, setKeepFieldSize] = useState(true);
    const id = useId();

    async function modalSubmit() {
        const options = {
            value: value,
            height: field.height,
            width: field.width,
            fit: fit === 'stretch' ? undefined : fit,
            shape: shape === 'rectangle' ? undefined : shape,
            cornerRadius: shape === 'rounded' ? positiveFieldProperty(cornerRadius) ?? 0 : undefined
        };
        if (value && value !== field.value) {
            const img = new Image();
            img.src = value;
            await img.decode();
            if (!keepFieldSize) {
                options.height = img.height;
                options.width = img.width;
            } else if (fit === 'stretch') {
                const canvas = document.createElement("canvas");
                canvas.width = field.width;
                canvas.height = field.height;
                canvas.getContext("2d").drawImage(img, 0, 0, field.width, field.height);
                options.value = canvas.toDataURL("image/png");
            }
            // Otherwise the original picture is kept, not distorted
        }
        if (onSubmit) {
            onSubmit(options);
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`picture_properties-${id}`} show={show} editor={editor} title={t('properties.prop_picture')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('properties.picture')}</Form.Label>
                <ImageEditor image={value} onChange={setValue} />
            </Form.Group>
            <Form.Group className="col-md-6">
                <Form.Check type="checkbox" checked={keepFieldSize} disabled={!!field.locked} label={t('properties.keepFieldSize')} onChange={e => setKeepFieldSize(e.target.checked)} />
            </Form.Group>
            <Form.Group controlId={`${id}-fit`}>
                <Form.Label>{t('properties.fit')}</Form.Label>
                <Form.Select value={fit} onChange={e => setFit(e.target.value)}>
                    {FITS.map(name => <option key={name} value={name}>{t('properties.fit_' + name)}</option>)}
                </Form.Select>
            </Form.Group>
            <Form.Group controlId={`${id}-shape`}>
                <Form.Label>{t('properties.shape')}</Form.Label>
                <Form.Select value={shape} onChange={e => setShape(e.target.value)}>
                    {SHAPES.map(name => <option key={name} value={name}>{t('properties.shape_' + name)}</option>)}
                </Form.Select>
            </Form.Group>
            {shape === 'rounded' &&
                <Form.Group controlId={`${id}-cornerradius`}>
                    <Form.Label>{t('properties.cornerradius')}</Form.Label>
                    <Form.Control type="number" min="0" value={cornerRadius} onChange={e => setCornerRadius(e.target.value)} />
                </Form.Group>
            }
        </DesignerModal>
    );
}

export default withTranslation()(PictureProperties);
