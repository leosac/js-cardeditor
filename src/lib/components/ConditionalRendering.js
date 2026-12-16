/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { Form } from "react-bootstrap";
import { withTranslation } from "react-i18next";
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import DesignerModal from "./DesignerModal";
import { getVariableNames } from "../edit/fields";

const TARGET_PROPERTIES = ['color', 'colorFill', 'isVisible', 'xPosition', 'yPosition', 'value'];

function isTrue(value) {
    return ['true', '1'].includes(String(value).trim().toLowerCase());
}

function ConditionalRendering({t, entries, show, editor, onClose, onSubmit}) {
    const [newEntries, setEntries] = useState((entries ?? []).map(entry => ({
        ...entry,
        // Former entries could be saved without it, while the first one was displayed
        targetProperty: entry.targetProperty || TARGET_PROPERTIES[0]
    })));
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit(newEntries.map(({source, isRegex, ...entry}) => ({
                ...(source?.trim() ? {source: source.trim().replace(/^%%/, '')} : {}),
                ...entry,
                ...(isRegex ? {isRegex: true} : {})
            })));
        }
        if (onClose) {
            onClose();
        }
    }

    function addEntry() {
        setEntries([
            ...newEntries,
            {
                condition: '',
                targetProperty: TARGET_PROPERTIES[0],
                propertyValue: ''
            }
        ]);
    }

    function removeEntry(index) {
        setEntries(newEntries.filter((e, i) => i !== index));
    }

    function setEntryProperty(property, index, val) {
        setEntries(newEntries.map((e, i) => {
            if (i === index) {
                const n = {...e};
                n[property] = val;
                return n;
            } else {
                return e;
            }
        }));
    }

    function setEntryCondition(index, val) {
        setEntryProperty('condition', index, val);
    }

    function setEntryTargetProperty(index, val) {
        const boolean = val === 'isVisible';
        const wasBoolean = newEntries[index].targetProperty === 'isVisible';
        setEntries(newEntries.map((e, i) => i !== index ? e : {
            ...e,
            targetProperty: val,
            ...(boolean !== wasBoolean ? {propertyValue: boolean ? 'true' : ''} : {})
        }));
    }

    function setEntryPropertyValue(index, val) {
        setEntryProperty('propertyValue', index, val);
    }

    return (
        <DesignerModal id={`conditional_rendering-${id}`} show={show} editor={editor} confirm={t('properties.update')} title={t('properties.conditional_rendering')} onClose={onClose} onSubmit={modalSubmit}>
            <div>
                <button className="btn btn-sm add_entry" onClick={() => addEntry()}>
                    <FontAwesomeIcon icon={["fas", "fa-plus-circle"]} style={{color: 'green'}} /> {t('properties.addentry')}
                </button>
            </div>
            <Form.Text as="p">{t('properties.condition_help')}</Form.Text>
            <datalist id={`${id}-variables`}>
                {show && getVariableNames(editor).map(name => <option key={name} value={name} />)}
            </datalist>
            <div id={`conditional_rendering_entries-${id}`}>
                {newEntries.map((entry, index) => {
                    return (
                        <div key={index} className="row mb-3" id={`rendering_entry_${index}-${id}`} data-index={index}>
                            <Form.Group className="col-md-6" controlId={`${id}-source-${index}`}>
                                <Form.Label>{t('properties.condition_source')}</Form.Label>
                                <Form.Control type="text" list={`${id}-variables`} autoComplete="off" value={entry.source ?? ''} placeholder={t('properties.condition_source_self')} onChange={e => setEntryProperty('source', index, e.target.value)} />
                            </Form.Group>
                            <Form.Group className="col-md-6" controlId={`${id}-condition-${index}`}>
                                <Form.Label>{t('properties.condition_string')}</Form.Label>
                                <Form.Control type="text" value={entry.condition} placeholder="" onChange={e => setEntryCondition(index, e.target.value)} />
                                <Form.Check type="checkbox" id={`${id}-regex-${index}`} label={t('properties.condition_regex')} checked={!!entry.isRegex} onChange={e => setEntryProperty('isRegex', index, e.target.checked)} />
                            </Form.Group>
                            <Form.Group className="col-md-5" controlId={`${id}-target-${index}`}>
                                <Form.Label>{t('properties.target_property')}</Form.Label>
                                <Form.Select value={entry.targetProperty} onChange={e => setEntryTargetProperty(index, e.target.value)}>
                                    {TARGET_PROPERTIES.map(name => <option key={name} value={name}>{t('properties.target_' + name)}</option>)}
                                    {!TARGET_PROPERTIES.includes(entry.targetProperty) && <option value={entry.targetProperty}>{entry.targetProperty}</option>}
                                </Form.Select>
                            </Form.Group>
                            <Form.Group className="col-md-4" controlId={`${id}-value-${index}`}>
                                <Form.Label>{t('properties.target_property_value')}</Form.Label>
                                {entry.targetProperty === 'isVisible' ?
                                    <Form.Select value={isTrue(entry.propertyValue) ? 'true' : 'false'} onChange={e => setEntryPropertyValue(index, e.target.value)}>
                                        <option value="true">{t('properties.visible_true')}</option>
                                        <option value="false">{t('properties.visible_false')}</option>
                                    </Form.Select> :
                                    <Form.Control type="text" value={entry.propertyValue} placeholder="" onChange={e => setEntryPropertyValue(index, e.target.value)} />
                                }
                            </Form.Group>
                            <Form.Group className="col-md-3">
                                <Form.Label>{t('common.action')}</Form.Label>
                                <button className="btn btn-danger remove_entry form-control" onClick={() => removeEntry(index)}>{t('common.remove')}</button>
                            </Form.Group>
                        </div>
                    )
                })}
            </div>
        </DesignerModal>
    );
}

export default withTranslation()(ConditionalRendering);