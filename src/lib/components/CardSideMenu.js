/**
 * @copyright Copyright (c) 2023, Leosac SAS - www.leosac.com
 *
 * @license GNU LGPL version 3
 **/
import React from "react";
import { withTranslation } from "react-i18next";
import { Menu, Item, Separator, Submenu, useContextMenu } from 'react-contexify';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import ThemeContext from "../ThemeContext";
import { canEditPoints, startEditPoints } from "../edit/polygon";
import { getLayoutGuides, canToggleLayoutGuide } from "../edit/guides";

function CardSideMenu({t, editor, cardside, canvas}) {
    const theme = React.useContext(ThemeContext);
    const id = React.useId();
    const { sideType, fieldlist, fieldPicker } = cardside.props;
    const hasFieldPicker = !!fieldPicker || (Array.isArray(fieldlist) && fieldlist.length > 0);
    const { show } = useContextMenu({id: 'carddesign_menu_' + sideType + '-' + id});
    cardside.showMenu = show;
    // Menu items must be direct children of the menu, not wrapped in a fragment
    const selected = cardside.renderer.data.fields.selected;
    const single = selected.length === 1 ? selected[0] : undefined;
    const locked = selected.length > 0 && selected.every(field => field.options.locked);
    const guides = getLayoutGuides(editor.props.enabledLayoutGuides);
    const shownGuides = editor.state.layout?.assets ?? {};
    
    return (
        <div>
            {cardside.renderer.data.fields.selected.length > 0 &&
                <Menu id={'carddesign_menu_' + sideType + '-' + id} theme={theme}>
                    {single &&
                        <Item onClick={() => cardside.editField()}>
                            <span><FontAwesomeIcon icon={["fas", "fa-edit"]} /> {t('menu.edit')}</span>
                        </Item>
                    }
                    {single && single.options.border &&
                        <Item onClick={() => cardside.editFieldBorder()}>
                            <span><FontAwesomeIcon icon={["fas", "fa-border-none"]} /> {t('menu.editborder')}</span>
                        </Item>
                    }
                    {single && canEditPoints(single) &&
                        <Item onClick={() => startEditPoints(cardside.renderer)}>
                            <span><FontAwesomeIcon icon={["fas", "fa-draw-polygon"]} /> {t('menu.editpoints')}</span>
                        </Item>
                    }
                    {single &&
                        <Item onClick={() => cardside.editInternalField()}>
                            <span><FontAwesomeIcon icon={["fas", "fa-edit"]} /> {t('menu.editinternal')}</span>
                        </Item>
                    }
                    {single &&
                        <Item onClick={() => cardside.editConditionalRenderingField()}>
                            <span><FontAwesomeIcon icon={["fas", "fa-arrows-to-eye"]} /> {t('menu.editconditional')}</span>
                        </Item>
                    }
                    <Separator />
                    <Item onClick={() => cardside.bringToFront()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-eye"]} /> {t('menu.bringtofront')}</span>
                    </Item>
                    <Item onClick={() => cardside.sendToBack()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-eye-low-vision"]} /> {t('menu.sendtoback')}</span>
                    </Item>
                    <Separator />
                    <Item onClick={() => cardside.toggleLock()}>
                        <span><FontAwesomeIcon icon={["fas", locked ? "fa-lock-open" : "fa-lock"]} /> {t(locked ? 'menu.unlock' : 'menu.lock')}</span>
                    </Item>
                    <Separator />
                    <Item onClick={() => cardside.renderer.features.fields.cutField()} disabled={locked}>
                        <span><FontAwesomeIcon icon={["fas", "fa-cut"]} /> {t('menu.cut')}</span>
                    </Item>
                    <Item onClick={() => cardside.renderer.features.fields.copyField()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-copy"]} /> {t('menu.copy')}</span>
                    </Item>
                    <Item onClick={() => cardside.renderer.features.fields.duplicateField()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-clone"]} /> {t('menu.duplicate')}</span>
                    </Item>
                    <Item onClick={() => cardside.renderer.features.fields.deleteField()} disabled={locked}>
                        <span><FontAwesomeIcon icon={["fas", "fa-remove"]} /> {t('menu.delete')}</span>
                    </Item>
                    <Separator />
                    <Item onClick={() => cardside.renderer.features.fields.unselectField()}>
                        <span>{t('menu.unselect')}</span>
                    </Item>
                </Menu>
            }

            {cardside.renderer.data.fields.selected.length === 0 &&
                <Menu id={'carddesign_menu_' + sideType + '-' + id} theme={theme}>
                    <Item onClick={({ triggerEvent }) => cardside.pasteFieldAtMouse(triggerEvent, canvas)}>
                        <span><FontAwesomeIcon icon={["fas", "fa-paste"]} /> {t('menu.paste')}</span>
                    </Item>
                    <Item onClick={() => editor.undoTemplate()} disabled={editor.state.snapshots.undo.length <= 1}>
                        <span><FontAwesomeIcon icon={["fas", "fa-rotate-left"]} /> {t('menu.undo')}</span>
                    </Item>
                    <Item onClick={() => editor.redoTemplate()} disabled={editor.state.snapshots.redo.length <= 0}>
                        <span><FontAwesomeIcon icon={["fas", "fa-rotate-right"]} /> {t('menu.redo')}</span>
                    </Item>
                    <Item onClick={() => editor.viewHistory()} disabled={editor.state.snapshots.undo.length <= 1 && editor.state.snapshots.redo.length <= 0}>
                        <span><FontAwesomeIcon icon={["fas", "fa-clock-rotate-left"]} /> {t('menu.history')}</span>
                    </Item>
                    <Separator />
                    {hasFieldPicker &&
                        <Item onClick={({ triggerEvent }) => cardside.addFieldFromList(triggerEvent, canvas)}>
                            <span><FontAwesomeIcon icon={["fas", "fa-list"]} /> {t('menu.addfieldfromlist')}</span>
                        </Item>
                    }
                    <Item onClick={() => cardside.editGrid()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-border-all"]} /> {t('menu.viewsettings')}</span>
                    </Item>
                    {guides.length > 0 &&
                        <Submenu label={<span><FontAwesomeIcon icon={["fas", "fa-ruler-combined"]} /> {t('menu.layoutguides')}</span>}>
                            {guides.map(guide => (
                                // Stays open, to show or hide several guides at once
                                <Item key={guide} closeOnClick={false} disabled={!canToggleLayoutGuide(shownGuides, guide)} onClick={() => editor.toggleLayoutGuide(guide)}>
                                    <span role="menuitemcheckbox" aria-checked={!!shownGuides[guide]}>
                                        <FontAwesomeIcon icon={["fas", "fa-check"]} fixedWidth style={{visibility: shownGuides[guide] ? 'visible' : 'hidden'}} /> {t('menu.guide_' + guide)}
                                    </span>
                                </Item>
                            ))}
                        </Submenu>
                    }
                    <Separator />
                    <Item onClick={() => cardside.editBackground()}>
                        <span><FontAwesomeIcon icon={["fas", "fa-paint-roller"]} /> {t('menu.background')}</span>
                    </Item>
                </Menu>
            }
        </div>
    );
}

export default withTranslation()(CardSideMenu);