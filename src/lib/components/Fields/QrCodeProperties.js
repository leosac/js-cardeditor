/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import { buildQRContent } from "@leosac/cardrendering";
import Form from 'react-bootstrap/Form';
import DesignerModal from "../DesignerModal";
import { getVariableNames } from "../../edit/fields";

const DEFAULT_VALUE = 'https://www.leosac.com';
const DATE_PLACEHOLDER = '2026-12-31 09:00';

// Inputs of each content type. `dense` contents need a larger QR code.
const CONTENT_TYPES = {
    vcard: {
        dense: true,
        inputs: [
            { name: 'firstName' }, { name: 'lastName' }, { name: 'organization' }, { name: 'jobTitle' },
            { name: 'phone' }, { name: 'mobile' }, { name: 'email' }, { name: 'website' },
            { name: 'street' }, { name: 'postalCode' }, { name: 'city' }, { name: 'region' }, { name: 'country' }
        ]
    },
    email: { inputs: [{ name: 'address', required: true }, { name: 'subject' }, { name: 'body', multiline: true }] },
    phone: { inputs: [{ name: 'number', required: true }] },
    sms: { inputs: [{ name: 'number', required: true }, { name: 'message', multiline: true }] },
    geo: {
        inputs: [
            { name: 'latitude', required: true, placeholder: '48.8584' },
            { name: 'longitude', required: true, placeholder: '2.2945' }
        ]
    },
    event: {
        dense: true,
        inputs: [
            { name: 'title', required: true },
            { name: 'start', required: true, placeholder: DATE_PLACEHOLDER },
            { name: 'end', placeholder: DATE_PLACEHOLDER },
            { name: 'allDay', checkbox: true },
            { name: 'location' },
            { name: 'description', multiline: true }
        ]
    }
};

function QrCodeProperties({t, field, show, editor, onClose, onSubmit}) {
    const [contentType, setContentType] = useState(field.content?.type ?? '');
    // Keep what was typed for each type, when switching between them
    const [contents, setContents] = useState(field.content ? { [field.content.type]: field.content } : {});
    const [value, setValue] = useState(field.content ? DEFAULT_VALUE : field.value);
    const [ecLevel, setEcLevel] = useState(field.ecLevel);
    const id = useId();

    const definition = CONTENT_TYPES[contentType];
    const content = contentType ? {
        ...Object.fromEntries(Object.entries(contents[contentType] ?? {}).filter(([, v]) => v !== '' && v !== false)),
        type: contentType
    } : undefined;
    const generated = content && show ? buildQRContent(content) : undefined;

    function setProperty(name, v) {
        setContents({...contents, [contentType]: {...contents[contentType], [name]: v}});
    }

    function modalSubmit() {
        if (onSubmit) {
            onSubmit({
                content: content,
                value: content ? generated : value,
                ecLevel: ecLevel
            });
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`qrCode_properties-${id}`} show={show} editor={editor} title={t('properties.prop_qrcode')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group controlId={`${id}-type`}>
                <Form.Label>{t('qrcode.contenttype')}</Form.Label>
                <Form.Control as="select" value={contentType} onChange={e => setContentType(e.target.value)}>
                    <option value="">{t('qrcode.type_text')}</option>
                    {Object.keys(CONTENT_TYPES).map(type => <option key={type} value={type}>{t('qrcode.type_' + type)}</option>)}
                </Form.Control>
            </Form.Group>
            {!contentType &&
                <Form.Group>
                    <Form.Label>{t('properties.value')}</Form.Label>
                    <Form.Control type="text" placeholder="Text" value={value} onChange={e => setValue(e.target.value)} />
                </Form.Group>
            }
            {definition && show &&
                <>
                    <Form.Text as="p" className="mt-2">{t('qrcode.help_variables')} {definition.dense && t('qrcode.help_size')}</Form.Text>
                    <datalist id={`${id}-variables`}>
                        {getVariableNames(editor).map(name => <option key={name} value={'%%' + name} />)}
                    </datalist>
                    {definition.inputs.map(input => {
                        const current = contents[contentType]?.[input.name];
                        return (
                            <Form.Group key={contentType + input.name} controlId={`${id}-${input.name}`}>
                                {input.checkbox ?
                                    <Form.Check type="checkbox" label={t('qrcode.' + input.name)} checked={current === true} onChange={e => setProperty(input.name, e.target.checked)} /> :
                                    <>
                                        <Form.Label>{t('qrcode.' + input.name)}{input.required && ' *'}</Form.Label>
                                        <Form.Control {...(input.multiline ? { as: 'textarea', rows: 2 } : { type: 'text', list: `${id}-variables` })}
                                            placeholder={input.placeholder} value={current ?? ''} onChange={e => setProperty(input.name, e.target.value)} />
                                    </>
                                }
                            </Form.Group>
                        );
                    })}
                    {generated === '' &&
                        <div className="alert alert-warning mt-2" role="alert">{t(contentType === 'vcard' ? 'qrcode.incomplete_vcard' : 'qrcode.incomplete')}</div>
                    }
                </>
            }
            <Form.Group>
                <Form.Label>{t('properties.errorcorrection')}</Form.Label>
                <Form.Control as="select" value={ecLevel} onChange={e => setEcLevel(e.target.value)}>
                    <option>L</option>
                    <option>M</option>
                    <option>Q</option>
                    <option>H</option>
                </Form.Control>
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(QrCodeProperties);