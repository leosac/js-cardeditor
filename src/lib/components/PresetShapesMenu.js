/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import { useRef, useState } from 'react';
import { withTranslation } from "react-i18next";
import Dropdown from 'react-bootstrap/Dropdown';
import Form from 'react-bootstrap/Form';
import { PRESET_SHAPES, getPresetShape, presetFactory } from '../edit/presets';

const COLUMNS = 6;
// Width of a shape tile, in rem
const TILE_WIDTH = 3.25;

function PresetShapeIcon({name, size = '1.2em'}) {
    const shape = getPresetShape(name);
    const width = shape.width / 75, height = shape.height / 75;
    return (
        <svg viewBox={`-0.05 -0.05 ${width + 0.1} ${height + 0.1}`} width={size} height={size} style={{verticalAlign: 'middle'}} aria-hidden="true">
            <polygon points={shape.points.map(p => `${p.x * width},${p.y * height}`).join(' ')} fill="currentColor" />
        </svg>
    );
}

// Case and accent insensitive text, for the search
function simplify(text) {
    return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Submenu of the shapes menu, creating other shapes (predefined free shapes): a searchable grid of shapes
 */
function PresetShapesMenu({t, id, factorytype, onSelect}) {
    const [show, setShow] = useState(false);
    const [search, setSearch] = useState('');
    const [hovered, setHovered] = useState(undefined);
    const searchInput = useRef(null);
    const active = PRESET_SHAPES.find(name => presetFactory(name) === factorytype);
    const label = name => t('create.preset_' + name);
    const shapes = PRESET_SHAPES.filter(name => simplify(label(name)).includes(simplify(search.trim())));
    const caption = hovered ?? active;

    function toggle(open) {
        setShow(open);
        if (open) {
            setSearch('');
            // Type to search right away
            setTimeout(() => searchInput.current?.focus());
        }
        setHovered(undefined);
    }

    function keepKey(e) {
        // The editor shortcuts (eg. Delete removing the selected fields) must not apply to the search
        if (e.key !== 'Escape') {
            e.stopPropagation();
        }
        if (e.key === 'Enter') {
            // Never submit the designer form, create the first shape found instead
            e.preventDefault();
            if (e.type === 'keydown' && shapes.length > 0) {
                setShow(false);
                onSelect(presetFactory(shapes[0]));
            }
        }
    }

    return (
        <Dropdown drop="end" show={show} onToggle={toggle}>
            <Dropdown.Toggle as="a" href="#preset_shapes" id={id} className={'dropdown-item' + (active ? ' active' : '')}>
                <PresetShapeIcon name="star5" /> {t('create.preset_shapes')}
            </Dropdown.Toggle>
            <Dropdown.Menu className="p-2" style={{width: `${COLUMNS * TILE_WIDTH + 1.75}rem`}}>
                <Form.Control ref={searchInput} type="search" size="sm" className="mb-2" placeholder={t('create.preset_search')}
                    aria-label={t('create.preset_search')} value={search} onChange={e => setSearch(e.target.value)}
                    onKeyDown={keepKey} onKeyUp={keepKey} />
                <div style={{display: 'grid', gridTemplateColumns: `repeat(${COLUMNS}, 1fr)`, gap: '0.25rem'}} onMouseLeave={() => setHovered(undefined)}>
                    {shapes.map(name => (
                        <Dropdown.Item key={name} id={`${id}_${name}`} href={'#preset_' + name} active={name === active}
                            className="d-flex justify-content-center align-items-center p-1 rounded" style={{height: '2.75rem'}}
                            title={label(name)} aria-label={label(name)}
                            onMouseEnter={() => setHovered(name)} onFocus={() => setHovered(name)}
                            onClick={() => onSelect(presetFactory(name))}>
                            <PresetShapeIcon name={name} size="1.75rem" />
                        </Dropdown.Item>
                    ))}
                </div>
                <div className="small text-muted text-center mt-2" aria-live="polite">
                    {shapes.length === 0 ? t('create.preset_none') : (caption ? label(caption) : '\u00a0')}
                </div>
            </Dropdown.Menu>
        </Dropdown>
    );
}

export default withTranslation()(PresetShapesMenu);
