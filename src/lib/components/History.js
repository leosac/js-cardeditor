/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import moment from 'moment';
import { useEffect, useId, useState } from 'react';
import { withTranslation } from "react-i18next";
import DateTimeRangePicker from '@wojtekmaj/react-datetimerange-picker';
import '@wojtekmaj/react-datetimerange-picker/dist/DateTimeRangePicker.css';
import 'react-calendar/dist/Calendar.css';
import 'react-clock/dist/Clock.css';
import Carousel from 'react-bootstrap/Carousel';
import DesignerModal from "./DesignerModal";

function History({t, snapshots, show, editor, onClose, onSubmit}) {
    const [dates, setDates] = useState(null);
    const [index, setIndex] = useState(0);
    const id = useId();

    useEffect(() => {
        if (show) {
            setIndex(0);
        }
    }, [show]);

    const [from, to] = Array.isArray(dates) ? dates : [null, null];
    const filtered = (snapshots || []).filter(snapshot => {
        const date = moment(snapshot.date);
        if (from && date.isBefore(from, 'minute')) {
            return false;
        }
        if (to && date.isAfter(to, 'minute')) {
            return false;
        }
        return true;
    });
    const activeIndex = index < filtered.length ? index : 0;

    function onDatesChange(newDates) {
        setDates(newDates);
        setIndex(0);
    }

    function formatDate(date)  {
        return moment(date).format('DD/MM/YYYY HH:mm:ss');
    }

    function modalSubmit() {
        if (onSubmit && filtered[activeIndex]) {
            onSubmit(filtered[activeIndex]);
        }
        if (onClose) {
            onClose();
        }
    }

    return (
        <DesignerModal id={`snapshothistory-${id}`} show={show} editor={editor} confirm={t('common.goto')} title={t('create.history')} onClose={onClose} onSubmit={modalSubmit}>
            {filtered.length > 0 ?
                <Carousel className="history-carousel" activeIndex={activeIndex} onSelect={(selectedIndex) => setIndex(selectedIndex)} interval={null} indicators={false} controls={filtered.length > 1}>
                    {filtered.map((snapshot, i) => (
                        <Carousel.Item key={i}>
                            {snapshot.preview ?
                                <img className="d-block w-100" src={snapshot.preview} alt={formatDate(snapshot.date)} /> :
                                <div className="history-carousel-nopreview">{formatDate(snapshot.date)}</div>
                            }
                        </Carousel.Item>
                    ))}
                </Carousel> :
                <div className="history-carousel-nopreview">-</div>
            }
            {filtered[activeIndex] &&
                <div className="text-center mt-2">
                    <i className="far fa-clock"></i> {formatDate(filtered[activeIndex].date)}
                    <span className="text-body-secondary ms-2">({activeIndex + 1} / {filtered.length})</span>
                </div>
            }
            <hr />
            <div className="d-flex justify-content-center">
                <DateTimeRangePicker onChange={onDatesChange} value={dates} />
            </div>
        </DesignerModal>
    );
}

export default withTranslation()(History);
