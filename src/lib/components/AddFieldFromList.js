/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useId, useState } from 'react';
import { Form } from "react-bootstrap";
import { withTranslation } from "react-i18next";
import DesignerModal from "./DesignerModal";

function AddFieldFromList({t, fieldlist, show, editor, onClose, onSubmit}) {
    const [selected, setSelected] = useState(0);
    const id = useId();

    function modalSubmit() {
        if (onSubmit) {
            onSubmit(fieldlist[selected] ?? fieldlist[0]);
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`addfieldfromlist-${id}`} show={show} editor={editor} confirm={t('common.add')} title={t('properties.addfield')} onClose={onClose} onSubmit={modalSubmit}>
            <Form.Group>
                <Form.Label>{t('common.name')}</Form.Label>
                <Form.Control as="select" value={selected} onChange={e => setSelected(Number(e.target.value))}>
                {fieldlist && fieldlist.map((field, index) => {
                    return (
                        <option key={index} value={index}>{field.name} ({t('create.' + (field.type ?? 'label'))})</option>
                    )
                })}
                </Form.Control>
            </Form.Group>
        </DesignerModal>
    );
}

export default withTranslation()(AddFieldFromList);